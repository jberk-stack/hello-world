#include "PluginEditor.h"

namespace
{
const juce::Colour orange { 0xfff08a1d };
const juce::Colour ink { 0xff1b1b1f };
} // namespace

void PedalLookAndFeel::drawRotarySlider (juce::Graphics& g, int x, int y, int width, int height, float sliderPos, float startAngle, float endAngle, juce::Slider&)
{
    const auto bounds = juce::Rectangle<float> ((float) x, (float) y, (float) width, (float) height).reduced (6.0f);
    const auto radius = juce::jmin (bounds.getWidth(), bounds.getHeight()) / 2.0f;
    const auto centre = bounds.getCentre();
    const auto angle = startAngle + sliderPos * (endAngle - startAngle);

    g.setColour (juce::Colours::black.withAlpha (0.35f));
    g.fillEllipse (juce::Rectangle<float> (radius * 2, radius * 2).withCentre (centre.translated (0.0f, 3.0f)));

    g.setGradientFill (juce::ColourGradient (juce::Colour (0xff4a4a52), centre.x - radius * 0.3f, centre.y - radius * 0.4f,
                                             juce::Colour (0xff17171b), centre.x + radius * 0.7f, centre.y + radius * 0.8f, true));
    g.fillEllipse (juce::Rectangle<float> (radius * 2, radius * 2).withCentre (centre));

    juce::Path tick;
    tick.addRoundedRectangle (-2.0f, -radius + 4.0f, 4.0f, radius * 0.38f, 2.0f);
    g.setColour (juce::Colours::white.withAlpha (0.95f));
    g.fillPath (tick, juce::AffineTransform::rotation (angle).translated (centre));
}

PhaserEditor::PhaserEditor (PhaserProcessor& p)
    : AudioProcessorEditor (&p)
{
    setLookAndFeel (&lookAndFeel);

    addKnob (rate, "rate", "RATE");
    addKnob (depth, "depth", "DEPTH");
    addKnob (feedback, "feedback", "RESONANCE");
    addKnob (mix, "mix", "MIX");

    stages.addItemList ({ "4", "6", "8" }, 1);
    stages.setColour (juce::ComboBox::backgroundColourId, ink);
    stages.setColour (juce::ComboBox::textColourId, orange);
    stages.setColour (juce::ComboBox::arrowColourId, orange);
    stages.setColour (juce::ComboBox::outlineColourId, ink);
    addAndMakeVisible (stages);
    stagesAttachment = std::make_unique<juce::AudioProcessorValueTreeState::ComboBoxAttachment> (p.apvts, "stages", stages);

    stagesLabel.setText ("STAGES", juce::dontSendNotification);
    stagesLabel.setColour (juce::Label::textColourId, ink);
    stagesLabel.setFont (juce::FontOptions (13.0f, juce::Font::bold));
    stagesLabel.setJustificationType (juce::Justification::centredRight);
    addAndMakeVisible (stagesLabel);

    bypass.setColour (juce::ToggleButton::textColourId, ink);
    bypass.setColour (juce::ToggleButton::tickColourId, ink);
    bypass.setColour (juce::ToggleButton::tickDisabledColourId, ink);
    addAndMakeVisible (bypass);
    bypassAttachment = std::make_unique<juce::AudioProcessorValueTreeState::ButtonAttachment> (p.apvts, "bypass", bypass);

    setSize (340, 430);
}

PhaserEditor::~PhaserEditor()
{
    setLookAndFeel (nullptr);
}

void PhaserEditor::addKnob (Knob& k, const juce::String& paramId, const juce::String& text)
{
    k.slider.setSliderStyle (juce::Slider::RotaryVerticalDrag);
    k.slider.setRotaryParameters (juce::MathConstants<float>::pi * 1.25f, juce::MathConstants<float>::pi * 2.75f, true);
    k.slider.setTextBoxStyle (juce::Slider::TextBoxBelow, false, 90, 18);
    k.slider.setColour (juce::Slider::textBoxTextColourId, ink.withAlpha (0.8f));
    k.slider.setColour (juce::Slider::textBoxOutlineColourId, juce::Colours::transparentBlack);
    k.slider.setDoubleClickReturnValue (true, 0.0); // overridden by the attachment with the parameter default
    addAndMakeVisible (k.slider);

    k.label.setText (text, juce::dontSendNotification);
    k.label.setJustificationType (juce::Justification::centred);
    k.label.setColour (juce::Label::textColourId, ink);
    k.label.setFont (juce::FontOptions (13.0f, juce::Font::bold));
    addAndMakeVisible (k.label);

    k.attachment = std::make_unique<juce::AudioProcessorValueTreeState::SliderAttachment> (
        static_cast<PhaserProcessor&> (processor).apvts, paramId, k.slider);
}

void PhaserEditor::paint (juce::Graphics& g)
{
    auto area = getLocalBounds().toFloat();
    g.setGradientFill (juce::ColourGradient (juce::Colour (0xffffa43a), 0.0f, 0.0f, juce::Colour (0xffc96b08), area.getWidth(), area.getHeight(), false));
    g.fillAll();

    g.setColour (juce::Colours::white.withAlpha (0.18f));
    g.drawRoundedRectangle (area.reduced (2.0f), 6.0f, 3.0f);

    g.setColour (ink);
    g.setFont (juce::FontOptions (30.0f, juce::Font::bold));
    g.drawText ("PHASE", 0, getHeight() - 112, getWidth(), 32, juce::Justification::centred);
    g.setFont (juce::FontOptions (13.0f, juce::Font::bold));
    g.drawText ("S H I F T E R", 0, getHeight() - 82, getWidth(), 18, juce::Justification::centred);
}

void PhaserEditor::resized()
{
    auto area = getLocalBounds().reduced (24, 24);
    auto knobs = area.removeFromTop (250);
    const int cellW = knobs.getWidth() / 2;
    const int cellH = knobs.getHeight() / 2;

    auto place = [&] (Knob& k, int col, int row)
    {
        auto cell = juce::Rectangle<int> (knobs.getX() + col * cellW, knobs.getY() + row * cellH, cellW, cellH);
        k.label.setBounds (cell.removeFromTop (18));
        k.slider.setBounds (cell);
    };
    place (rate, 0, 0);
    place (depth, 1, 0);
    place (feedback, 0, 1);
    place (mix, 1, 1);

    area.removeFromTop (14);
    auto row = area.removeFromTop (28);
    stagesLabel.setBounds (row.removeFromLeft (cellW).reduced (6, 0));
    stages.setBounds (row.withSizeKeepingCentre (70, 26).withX (row.getX() + 6));

    bypass.setBounds (getLocalBounds().removeFromBottom (44).withSizeKeepingCentre (110, 28));
}
