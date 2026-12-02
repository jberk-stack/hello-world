#include "PluginProcessor.h"
#include "PluginEditor.h"

namespace
{
constexpr float rateMin = 0.05f, rateMax = 10.0f;
constexpr float feedbackMax = 0.95f;
constexpr int chunk = 32; // parameter update granularity in samples
constexpr double smoothSeconds = 0.02;

juce::String percent (float v, int) { return juce::String (juce::roundToInt (v * 100.0f)) + " %"; }
} // namespace

juce::AudioProcessorValueTreeState::ParameterLayout PhaserProcessor::createLayout()
{
    using namespace juce;
    AudioProcessorValueTreeState::ParameterLayout layout;

    // Logarithmic rate, matching the web version.
    NormalisableRange<float> rateRange (
        rateMin, rateMax,
        [] (float lo, float hi, float n) { return lo * std::pow (hi / lo, n); },
        [] (float lo, float hi, float v) { return std::log (v / lo) / std::log (hi / lo); });

    layout.add (std::make_unique<AudioParameterFloat> (
        ParameterID { "rate", 1 }, "Rate", rateRange, 0.5f,
        AudioParameterFloatAttributes().withLabel ("Hz").withStringFromValueFunction ([] (float v, int) { return String (v, 2) + " Hz"; })));
    layout.add (std::make_unique<AudioParameterFloat> (
        ParameterID { "depth", 1 }, "Depth", NormalisableRange<float> (0.0f, 1.0f), 0.8f,
        AudioParameterFloatAttributes().withStringFromValueFunction (percent)));
    layout.add (std::make_unique<AudioParameterFloat> (
        ParameterID { "feedback", 1 }, "Resonance", NormalisableRange<float> (0.0f, feedbackMax), 0.4f,
        AudioParameterFloatAttributes().withStringFromValueFunction ([] (float v, int) { return percent (v / feedbackMax, 0); })));
    layout.add (std::make_unique<AudioParameterFloat> (
        ParameterID { "mix", 1 }, "Mix", NormalisableRange<float> (0.0f, 1.0f), 1.0f,
        AudioParameterFloatAttributes().withStringFromValueFunction (percent)));
    layout.add (std::make_unique<AudioParameterChoice> (
        ParameterID { "stages", 1 }, "Stages", StringArray { "4", "6", "8" }, 0));
    layout.add (std::make_unique<AudioParameterBool> (ParameterID { "bypass", 1 }, "Bypass", false));

    return layout;
}

PhaserProcessor::PhaserProcessor()
    : AudioProcessor (BusesProperties()
                          .withInput ("Input", juce::AudioChannelSet::stereo(), true)
                          .withOutput ("Output", juce::AudioChannelSet::stereo(), true)),
      apvts (*this, nullptr, "STATE", createLayout())
{
    rate = apvts.getRawParameterValue ("rate");
    depth = apvts.getRawParameterValue ("depth");
    feedback = apvts.getRawParameterValue ("feedback");
    mix = apvts.getRawParameterValue ("mix");
    stages = apvts.getRawParameterValue ("stages");
    bypassParam = dynamic_cast<juce::AudioParameterBool*> (apvts.getParameter ("bypass"));
}

bool PhaserProcessor::isBusesLayoutSupported (const BusesLayout& layouts) const
{
    const auto in = layouts.getMainInputChannelSet();
    const auto out = layouts.getMainOutputChannelSet();

    // mono -> mono, mono -> stereo (Logic's mono track with a stereo effect), stereo -> stereo
    if (in == juce::AudioChannelSet::mono())
        return out == juce::AudioChannelSet::mono() || out == juce::AudioChannelSet::stereo();
    return in == juce::AudioChannelSet::stereo() && out == juce::AudioChannelSet::stereo();
}

void PhaserProcessor::prepareToPlay (double sampleRate, int maxBlockSize)
{
    dsp.prepare (sampleRate);
    scratch.setSize (3, juce::jmax (1, maxBlockSize), false, true, false);

    smoothRate.reset (sampleRate, smoothSeconds);
    smoothDepth.reset (sampleRate, smoothSeconds);
    smoothFeedback.reset (sampleRate, smoothSeconds);
    smoothMix.reset (sampleRate, smoothSeconds);
    smoothActive.reset (sampleRate, 0.01);

    smoothRate.setCurrentAndTargetValue (rate->load());
    smoothDepth.setCurrentAndTargetValue (depth->load());
    smoothFeedback.setCurrentAndTargetValue (feedback->load());
    smoothMix.setCurrentAndTargetValue (mix->load());
    smoothActive.setCurrentAndTargetValue (bypassParam->get() ? 0.0f : 1.0f);
}

void PhaserProcessor::processBlock (juce::AudioBuffer<float>& buffer, juce::MidiBuffer&)
{
    juce::ScopedNoDenormals noDenormals;

    const int numSamples = buffer.getNumSamples();
    const int numIn = getTotalNumInputChannels();
    const int numOut = getTotalNumOutputChannels();
    if (numIn == 0 || numOut == 0 || numSamples == 0)
        return;
    if (scratch.getNumSamples() < numSamples)
        scratch.setSize (3, numSamples, false, false, true);

    smoothRate.setTargetValue (rate->load());
    smoothDepth.setTargetValue (depth->load());
    smoothFeedback.setTargetValue (feedback->load());
    smoothMix.setTargetValue (mix->load());
    smoothActive.setTargetValue (bypassParam->get() ? 0.0f : 1.0f);

    // Keep a copy of the dry signal: it feeds the DSP and the bypass crossfade, and the
    // output buffer may be the same memory as the input.
    float* dryL = scratch.getWritePointer (0);
    float* dryR = scratch.getWritePointer (1);
    std::copy_n (buffer.getReadPointer (0), numSamples, dryL);
    std::copy_n (buffer.getReadPointer (numIn > 1 ? 1 : 0), numSamples, dryR);

    float* outL = buffer.getWritePointer (0);
    // A mono-in / mono-out instance keeps the left chain and discards the right one.
    float* outR = numOut > 1 ? buffer.getWritePointer (1) : scratch.getWritePointer (2);

    phaser::Params p;
    p.stages = 4 + 2 * juce::roundToInt (stages->load());

    for (int start = 0; start < numSamples; start += chunk)
    {
        const int n = juce::jmin (chunk, numSamples - start);
        p.rate = smoothRate.skip (n);
        p.depth = smoothDepth.skip (n);
        p.feedback = smoothFeedback.skip (n);
        p.mix = smoothMix.skip (n);

        dsp.process (dryL + start, dryR + start, outL + start, outR + start, n, p);

        for (int i = 0; i < n; ++i)
        {
            const float active = smoothActive.getNextValue();
            outL[start + i] = dryL[start + i] + active * (outL[start + i] - dryL[start + i]);
            outR[start + i] = dryR[start + i] + active * (outR[start + i] - dryR[start + i]);
        }
    }
}

juce::AudioProcessorEditor* PhaserProcessor::createEditor()
{
    return new PhaserEditor (*this);
}

void PhaserProcessor::getStateInformation (juce::MemoryBlock& dest)
{
    if (auto xml = apvts.copyState().createXml())
        copyXmlToBinary (*xml, dest);
}

void PhaserProcessor::setStateInformation (const void* data, int size)
{
    if (auto xml = getXmlFromBinary (data, size))
        if (xml->hasTagName (apvts.state.getType()))
            apvts.replaceState (juce::ValueTree::fromXml (*xml));
}

juce::AudioProcessor* JUCE_CALLTYPE createPluginFilter()
{
    return new PhaserProcessor();
}
