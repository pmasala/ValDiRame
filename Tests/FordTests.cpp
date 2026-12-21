#include "Ford.h"
#include <cstdlib>
#include <iostream>

namespace
{
int checks = 0;
void verify(bool ok, const char* message)
{
    if (!ok) { std::cerr << "FAIL " << message << '\n'; std::exit(1); }
    ++checks;
    std::cout << "PASS " << message << '\n';
}
}
int main()
{
    using namespace rame;
    Ford sim;
    verify(sim.feet(0) > 0 && sim.feet(1) > 0, "spawn on dry ground");
    sim.bodies[0].xy = {0, 9};
    sim.bodies[1].xy = {0, 10.5};
    bool entered = false, dipped = false;
    for (int frame = 0; frame < 600; ++frame)
    {
        sim.advance({{0, -1}}, 1.0 / 60);
        entered |= sim.feet(0) < -0.25 && sim.feet(1) < -0.25;
        dipped |= sim.swimming(0) || sim.swimming(1);
    }
    verify(entered && !dipped && sim.nextRing > 0, "both wade through ford and leave ripples");
    verify(sim.bodies[1].xy.y < -5 && sim.feet(1) > 0, "companion leaves water on opposite bank");
    sim.advance({{}, false, true}, 0);
    verify(sim.current == 1, "transfer control to dog");
    sim.advance({{}, false, false, true}, 0);
    const auto waitingAt = sim.bodies[0].xy;
    for (int j = 0; j < 80; ++j) sim.advance({{0, 1}, true}, 0.1);
    verify((waitingAt - sim.bodies[0].xy).length() == 0, "wait command holds position");
    sim.advance({{}, false, false, false, true}, 0);
    for (int j = 0; j < 200; ++j) sim.advance({}, 0.1);
    verify((sim.bodies[0].xy - sim.bodies[1].xy).length() < 1.5, "recall across water");
    bool quiet = true;
    for (const auto& ring : sim.ripples) quiet &= ring.age >= 1.0;
    verify(quiet, "ripples decay at rest");

    sim.bodies[0].xy = {84, river(84)};
    sim.bodies[1].xy = {86, river(86)};
    verify(sim.swimming(0) && sim.swimming(1) && sim.feet(1) > sim.feet(0), "different flotation depths");
    Ford a, b;
    for (int j = 0; j < 300; ++j) a.advance({{1,1},true}, 1.0/30);
    for (int j = 0; j < 1200; ++j) b.advance({{1,1},true}, 1.0/120);
    verify((a.bodies[0].xy - b.bodies[0].xy).length() < 0.05, "30 vs 120 Hz position");
    verify(std::abs((a.bodies[0].xy - Ford{}.bodies[0].xy).length() - 52) < 0.001, "normalised diagonal speed");
    const double hour = a.hour;
    for (int j = 0; j < 600; ++j) a.advance({{1,0},true}, 0.1, 60);
    verify(std::abs(a.hour - hour) < 1e-7, "full day and midnight rollover");
    verify(a.bodies[0].xy.x <= Limit - 1 && a.bodies[1].xy.x <= Limit - 1, "playable bounds");
    std::cout << checks << " simulation checks passed\n";
}
