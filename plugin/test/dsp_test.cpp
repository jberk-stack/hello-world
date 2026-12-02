// Standalone tests for the JUCE-free phaser DSP.
//   dsp_test                 run the unit tests
//   dsp_test --dump out.bin  write reference output for test/parity.mjs

#include "../Source/PhaserDSP.h"

#include <cstdint>
#include <cstdio>
#include <cstring>
#include <vector>

using phaser::Params;
using phaser::PhaserDSP;

namespace
{
constexpr double SR = 48000.0;
int failures = 0;

#define CHECK(cond, ...)                                          \
    do                                                            \
    {                                                             \
        if (! (cond))                                             \
        {                                                         \
            ++failures;                                           \
            std::printf ("  FAIL %s:%d: %s  ", __FILE__, __LINE__, #cond); \
            std::printf (__VA_ARGS__);                            \
            std::printf ("\n");                                   \
        }                                                         \
    } while (0)

std::vector<float> sine (double f, double seconds)
{
    std::vector<float> x ((size_t) (SR * seconds));
    for (size_t i = 0; i < x.size(); ++i)
        x[i] = (float) std::sin (phaser::twoPi * f * (double) i / SR);
    return x;
}

// Same generator as the JS tests / demo so test/parity.mjs sees identical input.
std::vector<float> noise (size_t n, double amp)
{
    std::vector<float> x (n);
    uint32_t seed = 1;
    for (auto& v : x)
    {
        seed = seed * 1664525u + 1013904223u;
        v = (float) (((double) seed / 4294967295.0 * 2.0 - 1.0) * amp);
    }
    return x;
}

struct Result { std::vector<float> l, r; };

Result run (const std::vector<float>& inL, const std::vector<float>& inR, const Params& p)
{
    PhaserDSP dsp;
    dsp.prepare (SR);
    Result out { std::vector<float> (inL.size()), std::vector<float> (inL.size()) };
    dsp.process (inL.data(), inR.data(), out.l.data(), out.r.data(), (int) inL.size(), p);
    return out;
}

Result run (const std::vector<float>& in, const Params& p) { return run (in, in, p); }

double rms (const float* x, size_t n)
{
    double s = 0;
    for (size_t i = 0; i < n; ++i) s += (double) x[i] * x[i];
    return std::sqrt (s / (double) n);
}

Params base()
{
    Params p;
    p.rate = 0.5; p.depth = 0; p.feedback = 0; p.mix = 1; p.stages = 4;
    return p;
}

double gainAt (double f, const Params& p)
{
    auto x = sine (f, 0.4);
    auto out = run (x, p);
    const size_t skip = (size_t) (SR * 0.1);
    return rms (out.l.data() + skip, x.size() - skip) / rms (x.data() + skip, x.size() - skip);
}

std::vector<double> sweep()
{
    std::vector<double> f;
    for (int i = 0; i < 120; ++i) f.push_back (40.0 * std::pow (12000.0 / 40.0, i / 119.0));
    return f;
}

void testPassthrough()
{
    std::printf ("mix = 0 passes the signal through unchanged\n");
    auto p = base();
    p.mix = 0;
    for (double f : { 100.0, 700.0, 3000.0 })
        CHECK (std::abs (gainAt (f, p) - 1.0) < 1e-3, "f=%g", f);
}

void testNotches()
{
    std::printf ("a static phaser notches the spectrum but leaves lows alone\n");
    double mn = 1e9;
    for (double f : sweep()) mn = std::min (mn, gainAt (f, base()));
    CHECK (mn < 0.05, "deepest notch %g", mn);
    CHECK (gainAt (40.0, base()) > 0.95, "low end");
}

int countNotches (int stages)
{
    auto p = base();
    p.stages = stages;
    std::vector<double> g;
    for (double f : sweep()) g.push_back (gainAt (f, p));
    int count = 0;
    for (size_t i = 1; i + 1 < g.size(); ++i)
        if (g[i] < g[i - 1] && g[i] < g[i + 1] && g[i] < 0.5) ++count;
    return count;
}

void testStages()
{
    std::printf ("more stages create more notches\n");
    const int n4 = countNotches (4), n8 = countNotches (8);
    CHECK (n4 >= 1, "4 stages -> %d", n4);
    CHECK (n8 > n4, "8 stages %d vs 4 stages %d", n8, n4);
}

double envelopeRatio (const Params& p)
{
    auto x = sine (1000, 4);
    auto out = run (x, p);
    const size_t win = 2400;
    double mx = 0, mn = 1e9;
    for (size_t i = (size_t) SR; i + win < x.size(); i += win)
    {
        const double v = rms (out.l.data() + i, win);
        mx = std::max (mx, v);
        mn = std::min (mn, v);
    }
    return mx / mn;
}

void testLfo()
{
    std::printf ("the LFO sweeps the notches, modulating a fixed tone\n");
    auto flat = base();
    auto swept = base();
    swept.depth = 1; swept.rate = 1;
    CHECK (envelopeRatio (flat) < 1.05, "depth 0");
    CHECK (envelopeRatio (swept) > 2.0, "depth 1");
}

void testStereo()
{
    std::printf ("channels sweep out of phase\n");
    auto p = base();
    p.depth = 1; p.rate = 1;
    auto x = sine (1000, 2);
    auto out = run (x, p);
    double diff = 0;
    for (size_t i = (size_t) SR; i < x.size(); ++i) diff += std::abs (out.l[i] - out.r[i]);
    CHECK (diff / (double) (x.size() - (size_t) SR) > 0.05, "diff %g", diff);
}

void testIndependentInputs()
{
    std::printf ("stereo input: each side is processed from its own input\n");
    auto p = base();
    p.depth = 1; p.rate = 1;
    auto x = sine (1000, 1);
    std::vector<float> silence (x.size(), 0.0f);
    auto out = run (x, silence, p);
    CHECK (rms (out.l.data(), x.size()) > 0.1, "left has signal");
    CHECK (rms (out.r.data(), x.size()) < 1e-9, "right stays silent");
}

void testStability()
{
    std::printf ("maximum resonance on noise stays finite and bounded\n");
    auto x = noise ((size_t) SR * 3, 0.5);
    Params p;
    p.rate = 5; p.depth = 1; p.feedback = 0.95; p.mix = 1; p.stages = 8;
    auto out = run (x, p);
    bool ok = true;
    for (size_t i = 0; i < x.size(); ++i)
        ok = ok && std::isfinite (out.l[i]) && std::isfinite (out.r[i]) && std::abs (out.l[i]) < 20 && std::abs (out.r[i]) < 20;
    CHECK (ok, "unbounded output");
}

void testInPlace()
{
    std::printf ("in-place processing matches out-of-place\n");
    auto x = noise (4096, 0.5);
    Params p;
    p.rate = 2; p.depth = 0.7; p.feedback = 0.6; p.mix = 0.8; p.stages = 6;
    auto ref = run (x, p);
    auto a = x, b = x;
    PhaserDSP dsp;
    dsp.prepare (SR);
    dsp.process (a.data(), b.data(), a.data(), b.data(), (int) a.size(), p);
    CHECK (std::memcmp (a.data(), ref.l.data(), a.size() * sizeof (float)) == 0, "left");
    CHECK (std::memcmp (b.data(), ref.r.data(), b.size() * sizeof (float)) == 0, "right");
}

void testBlockSplitInvariance()
{
    std::printf ("splitting a buffer into blocks does not change the output\n");
    auto x = noise (5000, 0.5);
    Params p;
    p.rate = 3; p.depth = 0.9; p.feedback = 0.5; p.mix = 1; p.stages = 4;
    auto ref = run (x, p);
    PhaserDSP dsp;
    dsp.prepare (SR);
    std::vector<float> l (x.size()), r (x.size());
    for (size_t i = 0; i < x.size(); i += 37)
    {
        const int n = (int) std::min<size_t> (37, x.size() - i);
        dsp.process (x.data() + i, x.data() + i, l.data() + i, r.data() + i, n, p);
    }
    CHECK (std::memcmp (l.data(), ref.l.data(), l.size() * sizeof (float)) == 0, "left");
    CHECK (std::memcmp (r.data(), ref.r.data(), r.size() * sizeof (float)) == 0, "right");
}

int dump (const char* path)
{
    const Params sets[] = {
        { 0.5, 0.8, 0.4, 1.0, 4 },
        { 4.0, 1.0, 0.9, 0.7, 8 },
        { 0.1, 0.3, 0.0, 0.5, 6 },
    };
    auto x = noise (8192, 0.5);
    FILE* f = std::fopen (path, "wb");
    if (! f) return 1;
    for (const auto& p : sets)
    {
        auto out = run (x, p);
        std::fwrite (out.l.data(), sizeof (float), out.l.size(), f);
        std::fwrite (out.r.data(), sizeof (float), out.r.size(), f);
    }
    std::fclose (f);
    return 0;
}
} // namespace

int main (int argc, char** argv)
{
    if (argc == 3 && std::strcmp (argv[1], "--dump") == 0)
        return dump (argv[2]);

    testPassthrough();
    testNotches();
    testStages();
    testLfo();
    testStereo();
    testIndependentInputs();
    testStability();
    testInPlace();
    testBlockSplitInvariance();

    std::printf (failures == 0 ? "\nall tests passed\n" : "\n%d check(s) failed\n", failures);
    return failures == 0 ? 0 : 1;
}
