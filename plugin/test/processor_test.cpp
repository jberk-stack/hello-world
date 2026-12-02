// Drives the real PhaserProcessor (the code that ships inside the AU / VST3) without a host.

#include "../Source/PluginProcessor.h"

#include <cstdio>

namespace
{
int failures = 0;
#define CHECK(cond, ...)                                                   \
    do                                                                     \
    {                                                                      \
        if (! (cond))                                                      \
        {                                                                  \
            ++failures;                                                    \
            std::printf ("  FAIL line %d: %s  ", __LINE__, #cond);          \
            std::printf (__VA_ARGS__);                                     \
            std::printf ("\n");                                            \
        }                                                                  \
    } while (0)

constexpr double SR = 48000.0;
constexpr int blockSize = 480;
constexpr int numBlocks = 100;

void setParam (PhaserProcessor& p, const char* id, float plainValue)
{
    auto* param = p.apvts.getParameter (id);
    param->setValueNotifyingHost (param->convertTo0to1 (plainValue));
}

std::unique_ptr<PhaserProcessor> make (int ins, int outs)
{
    auto p = std::make_unique<PhaserProcessor>();
    juce::AudioProcessor::BusesLayout layout;
    layout.inputBuses.add (ins == 1 ? juce::AudioChannelSet::mono() : juce::AudioChannelSet::stereo());
    layout.outputBuses.add (outs == 1 ? juce::AudioChannelSet::mono() : juce::AudioChannelSet::stereo());
    const bool supported = p->isBusesLayoutSupported (layout);
    std::printf ("  layout %din/%dout supported: %d\n", ins, outs, (int) supported);
    CHECK (supported, "layout %d/%d", ins, outs);
    p->setBusesLayout (layout);
    return p;
}

struct Rendered
{
    juce::AudioBuffer<float> in, out;
};

// Plays a guitar-ish signal (two sines plus a little noise) through the processor.
Rendered render (PhaserProcessor& p, int ins, int outs)
{
    p.prepareToPlay (SR, blockSize);
    const int channels = juce::jmax (ins, outs);
    Rendered r { juce::AudioBuffer<float> (ins, blockSize * numBlocks), juce::AudioBuffer<float> (outs, blockSize * numBlocks) };
    juce::Random rng (42);
    for (int c = 0; c < ins; ++c)
        for (int i = 0; i < r.in.getNumSamples(); ++i)
            r.in.setSample (c, i, 0.3f * std::sin (juce::MathConstants<float>::twoPi * 220.0f * (float) i / (float) SR)
                                      + 0.2f * std::sin (juce::MathConstants<float>::twoPi * 1330.0f * (float) i / (float) SR)
                                      + 0.01f * (rng.nextFloat() - 0.5f));

    juce::MidiBuffer midi;
    for (int b = 0; b < numBlocks; ++b)
    {
        juce::AudioBuffer<float> block (channels, blockSize);
        block.clear();
        for (int c = 0; c < ins; ++c)
            block.copyFrom (c, 0, r.in, c, b * blockSize, blockSize);
        p.processBlock (block, midi);
        for (int c = 0; c < outs; ++c)
            r.out.copyFrom (c, b * blockSize, block, c, 0, blockSize);
    }
    return r;
}

float maxDiff (const juce::AudioBuffer<float>& a, int ca, const juce::AudioBuffer<float>& b, int cb)
{
    float d = 0;
    for (int i = 0; i < a.getNumSamples(); ++i)
        d = juce::jmax (d, std::abs (a.getSample (ca, i) - b.getSample (cb, i)));
    return d;
}

bool allFinite (const juce::AudioBuffer<float>& b)
{
    for (int c = 0; c < b.getNumChannels(); ++c)
        for (int i = 0; i < b.getNumSamples(); ++i)
            if (! std::isfinite (b.getSample (c, i)) || std::abs (b.getSample (c, i)) > 10.0f)
                return false;
    return true;
}

void testBypassIsBitExact()
{
    std::printf ("bypass passes audio through bit-exactly\n");
    auto p = make (2, 2);
    setParam (*p, "bypass", 1.0f);
    auto r = render (*p, 2, 2);
    CHECK (maxDiff (r.in, 0, r.out, 0) == 0.0f, "left");
    CHECK (maxDiff (r.in, 1, r.out, 1) == 0.0f, "right");
}

void testEffectMatchesDsp()
{
    std::printf ("active processor output matches the DSP core\n");
    auto p = make (2, 2);
    auto r = render (*p, 2, 2);

    // Defaults: rate 0.5, depth 0.8, resonance 0.4, mix 1, 4 stages.
    phaser::PhaserDSP dsp;
    dsp.prepare (SR);
    juce::AudioBuffer<float> ref (2, r.in.getNumSamples());
    phaser::Params params;
    dsp.process (r.in.getReadPointer (0), r.in.getReadPointer (1), ref.getWritePointer (0), ref.getWritePointer (1), ref.getNumSamples(), params);

    CHECK (maxDiff (ref, 0, r.out, 0) < 1e-5f, "left %g", maxDiff (ref, 0, r.out, 0));
    CHECK (maxDiff (ref, 1, r.out, 1) < 1e-5f, "right %g", maxDiff (ref, 1, r.out, 1));
    CHECK (maxDiff (r.in, 0, r.out, 0) > 0.05f, "effect should audibly change the signal");
}

void testMonoToStereo()
{
    std::printf ("mono in -> stereo out gives a decorrelated stereo image\n");
    auto p = make (1, 2);
    setParam (*p, "depth", 1.0f);
    setParam (*p, "rate", 1.0f);
    auto r = render (*p, 1, 2);
    CHECK (allFinite (r.out), "finite");
    CHECK (maxDiff (r.out, 0, r.out, 1) > 0.05f, "L and R should differ");
}

void testMonoToMono()
{
    std::printf ("mono in -> mono out\n");
    auto p = make (1, 1);
    auto r = render (*p, 1, 1);
    CHECK (allFinite (r.out), "finite");
    CHECK (maxDiff (r.in, 0, r.out, 0) > 0.05f, "processed");
}

void testMixZeroAndSettings()
{
    std::printf ("mix = 0 is dry; stages and resonance settings stay stable\n");
    {
        auto p = make (2, 2);
        setParam (*p, "mix", 0.0f);
        auto r = render (*p, 2, 2);
        CHECK (maxDiff (r.in, 0, r.out, 0) < 1e-6f, "dry");
    }
    for (float stages : { 0.0f, 1.0f, 2.0f })
    {
        auto p = make (2, 2);
        setParam (*p, "stages", stages);
        setParam (*p, "feedback", 0.95f);
        setParam (*p, "rate", 10.0f);
        auto r = render (*p, 2, 2);
        CHECK (allFinite (r.out), "stages index %g", stages);
    }
}

void testStateRoundTrip()
{
    std::printf ("state save / restore\n");
    auto a = make (2, 2);
    setParam (*a, "rate", 3.3f);
    setParam (*a, "stages", 2.0f);
    setParam (*a, "bypass", 1.0f);
    juce::MemoryBlock state;
    a->getStateInformation (state);

    auto b = make (2, 2);
    b->setStateInformation (state.getData(), (int) state.getSize());
    CHECK (std::abs (b->apvts.getRawParameterValue ("rate")->load() - 3.3f) < 1e-3f, "rate");
    CHECK (juce::roundToInt (b->apvts.getRawParameterValue ("stages")->load()) == 2, "stages");
    CHECK (b->getBypassParameter()->getValue() > 0.5f, "bypass");
}
} // namespace

int main()
{
    juce::ScopedJuceInitialiser_GUI init;
    testBypassIsBitExact();
    testEffectMatchesDsp();
    testMonoToStereo();
    testMonoToMono();
    testMixZeroAndSettings();
    testStateRoundTrip();
    std::printf (failures == 0 ? "\nall processor tests passed\n" : "\n%d check(s) failed\n", failures);
    return failures == 0 ? 0 : 1;
}
