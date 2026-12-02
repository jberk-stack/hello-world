#pragma once

// Phaser DSP core. Header-only and free of JUCE so it can be unit-tested on its
// own. It is a line-for-line port of ../../src/phaser-dsp.js; test/parity.mjs
// checks that both implementations produce the same samples.
//
// Each channel is a chain of first-order all-pass filters whose corner
// frequencies are swept by a sine LFO. The chain output is fed back to its input
// (resonance) and summed with the dry signal, which carves moving notches into
// the spectrum. The right channel's LFO runs 90 degrees ahead of the left.

#include <algorithm>
#include <array>
#include <cmath>

namespace phaser
{
constexpr int maxStages = 8;
constexpr double centerHz = 700.0;
constexpr double sweepOctaves = 2.0;
constexpr int coefInterval = 8;
constexpr double twoPi = 6.283185307179586476925286766559;

// Staggered corner frequencies spread the notches apart.
constexpr std::array<double, maxStages> stageRatios { 1, 1.35, 1.8, 2.4, 3.2, 4.3, 5.7, 7.6 };

struct Params
{
    double rate = 0.5;      // Hz
    double depth = 0.8;     // 0..1
    double feedback = 0.4;  // 0..0.95
    double mix = 1.0;       // 0..1
    int stages = 4;         // 2, 4, 6 or 8
};

class PhaserDSP
{
public:
    void prepare (double newSampleRate)
    {
        sampleRate = newSampleRate;
        reset();
    }

    void reset()
    {
        phase = 0.0;
        counter = 0;
        left = {};
        right = {};
        updateCoefficients (0.0, 0.0, 0.0);
    }

    // inR may equal inL for a mono source. Buffers may be processed in place.
    void process (const float* inL, const float* inR, float* outL, float* outR, int numSamples, const Params& p)
    {
        const int stages = std::max (2, std::min (maxStages, p.stages & ~1));
        const double fbAmount = std::clamp (p.feedback, 0.0, 0.97);
        const double mix = std::clamp (p.mix, 0.0, 1.0);
        const double wetGain = 0.5 * mix;
        const double dryGain = 1.0 - wetGain;
        const double inc = (twoPi * p.rate) / sampleRate;

        for (int n = 0; n < numSamples; ++n)
        {
            if (counter == 0)
                updateCoefficients (p.depth, std::sin (phase), std::sin (phase + twoPi / 4.0));

            counter = (counter + 1) % coefInterval;
            phase += inc;
            if (phase > twoPi)
                phase -= twoPi;

            const double xl = inL[n];
            const double xr = inR[n];

            // tanh keeps the resonant loop bounded instead of blowing up.
            const double l = left.process (xl + std::tanh (left.fb * fbAmount), stages);
            const double r = right.process (xr + std::tanh (right.fb * fbAmount), stages);
            left.fb = l;
            right.fb = r;

            outL[n] = static_cast<float> (xl * dryGain + l * wetGain);
            outR[n] = static_cast<float> (xr * dryGain + r * wetGain);
        }
    }

private:
    struct Chain
    {
        std::array<double, maxStages> x1 {}, y1 {}, coef {};
        double fb = 0.0;

        double process (double input, int stages)
        {
            double s = input;
            for (int i = 0; i < stages; ++i)
            {
                const double a = coef[(size_t) i];
                const double y = a * s + x1[(size_t) i] - a * y1[(size_t) i];
                x1[(size_t) i] = s;
                y1[(size_t) i] = y;
                s = y;
            }
            return s;
        }
    };

    void updateCoefficients (double depth, double lfoL, double lfoR)
    {
        const double nyquistLimit = sampleRate * 0.45;
        const double lfos[2] = { lfoL, lfoR };
        Chain* chains[2] = { &left, &right };

        for (int c = 0; c < 2; ++c)
        {
            const double base = centerHz * std::pow (2.0, lfos[c] * depth * sweepOctaves);
            for (size_t i = 0; i < (size_t) maxStages; ++i)
            {
                const double f = std::min (base * stageRatios[i], nyquistLimit);
                const double t = std::tan ((3.14159265358979323846 * f) / sampleRate);
                chains[c]->coef[i] = (t - 1.0) / (t + 1.0);
            }
        }
    }

    double sampleRate = 48000.0;
    double phase = 0.0;
    int counter = 0;
    Chain left, right;
};
} // namespace phaser
