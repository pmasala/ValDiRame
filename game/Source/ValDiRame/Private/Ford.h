#pragma once

// Simulation in metres and seconds. No engine state or rendering dependencies.
#include <algorithm>
#include <array>
#include <cmath>

namespace rame
{
constexpr double Limit = 125.0;
constexpr double Tau = 6.283185307179586;
constexpr double DaySeconds = 3600.0;

struct Point
{
    double x = 0, y = 0;
    Point operator+(Point b) const { return {x + b.x, y + b.y}; }
    Point operator-(Point b) const { return {x - b.x, y - b.y}; }
    Point operator*(double s) const { return {x * s, y * s}; }
    double length() const { return std::hypot(x, y); }
};

inline double ease(double t)
{
    t = std::clamp(t, 0.0, 1.0);
    return t * t * (3.0 - 2.0 * t);
}

inline double river(double x)
{
    return 4.5 * std::sin(x / 17) + 1.6 * std::sin(x / 6);
}

inline double bank(Point p)
{
    const double lake = 27.0 * std::exp(-std::pow((p.x - 84) / 30, 2));
    return std::abs(p.y - river(p.x)) - (5.0 + lake + 0.8 * std::sin(p.x / 7));
}

inline double terrainAt(Point p, double d)
{
    if (d < 0)
    {
        const double channel = ease((std::abs(p.x) - 4.0) / 18.0);
        return (0.32 + channel * 1.65) * -ease(-d / 4.0);
    }
    const double hills = 2.8 + 1.55 * std::sin(p.x / 14) + 1.0 * std::cos(p.y / 9);
    return 0.72 * ease(d / 5.0) + hills * ease((d - 4) / 34.0);
}

inline double terrain(Point p) { return terrainAt(p, bank(p)); }

struct Walker
{
    Point xy;
    double yaw = 0;
    double stride = 0;
    double cooldown = 0;
};
struct Ripple
{
    Point xy;
    double age = 1.0;
};
struct Input
{
    Point direction;
    bool run = false;
    bool switchRole = false;
    bool toggleWait = false;
    bool call = false;
};

struct Ford
{
    std::array<Walker, 2> bodies{{{{-9, 8.5}}, {{-8.5, 10.1}}}};
    std::array<Ripple, 12> ripples{};
    int current = 0;
    bool waiting = false;
    double seconds = 0;
    double hour = 17.45;
    unsigned nextRing = 0;
    // The host may add a walkable surface above the stream bed.
    double (*floorAt)(Point) = terrain;

    double boundary=Limit-1;
    // Optional multi-storey surface for hosts that track a floor per actor.
    double (*levelAt)(int,Point) = nullptr;
    static double immersion(int i) { return i == 0 ? 1.08 : 0.48; }
    double dogDraft = immersion(1);
    double draft(int i) const { return i ? dogDraft : immersion(0); }
    double feet(int i) const { return std::max(-draft(i), levelAt ? levelAt(i,bodies[i].xy) : floorAt(bodies[i].xy)); }
    bool swimming(int i) const { return floorAt(bodies[i].xy) < -draft(i); }

    // Resolve the actual displacement before generating stride, yaw or waves.
    template<class Resolve>
    void moveWith(int i, Point direction, double speed, double dt, Resolve resolve)
    {
        auto& body = bodies[i];
        body.cooldown -= dt;
        const double norm = direction.length();
        if (norm < 0.001) return;

        const double depth = -floorAt(body.xy);
        const double vmax = swimming(i) ? 1.75 : (depth > 0.0 ? 2.15 : speed);
        Point dest = body.xy + direction * (std::min(speed, vmax) * dt / std::max(1.0, norm));
        dest.x = std::clamp(dest.x, -boundary, boundary);
        dest.y = std::clamp(dest.y, -boundary, boundary);
        dest = resolve(body.xy, dest);
        const Point delta = dest - body.xy;
        if (delta.length() < 1e-6) return;
        body.xy = dest;
        body.stride += delta.length() * (i == 0 ? 4.0 : 5.8);
        body.yaw = std::atan2(delta.y, delta.x);
        if (floorAt(dest) < -0.02 && body.cooldown <= 0)
        {
            ripples[nextRing++ % ripples.size()] = {dest, 0.0};
            body.cooldown = i == 0 ? 0.32 : 0.24;
        }
    }

    void move(int i, Point direction, double speed, double dt)
    {
        moveWith(i, direction, speed, dt, [](Point, Point to){return to;});
    }

    // Commands are edges, movement is a level. Subdivide motion after a long frame.
    template<class Motion>
    void advanceWith(Input in, double dt, double clockSpeed, Motion integrate)
    {
        if (in.switchRole) { current = 1 - current; waiting = false; }
        if (in.toggleWait) waiting = !waiting;
        if (in.call) waiting = false;

        const double elapsed = std::clamp(dt, 0.0, 0.25);
        const int steps = std::max(1, static_cast<int>(std::ceil(elapsed * 60)));
        const double step = elapsed / steps;
        for (int k = 0; k < steps; ++k)
        {
            seconds += step;
            hour = std::fmod(hour + 24 * step * clockSpeed / DaySeconds, 24.0);
            for (auto& ring : ripples) ring.age = std::min(1.0, ring.age + step);
            integrate(step);
        }
    }

    void advance(Input in, double dt, double clockSpeed = 1.0)
    {
        advanceWith(in, dt, clockSpeed, [&](double step){
            move(current, in.direction, in.run ? 5.2 : 2.45, step);
            if (!waiting)
            {
                const Point gap = bodies[current].xy - bodies[1 - current].xy;
                const double distance = gap.length();
                const double speed = std::clamp((distance - 1.45) * 2.6, 0.0, 6.4);
                move(1 - current, gap * (1.0 / std::max(1.0, distance)), speed, step);
            }
        });
    }
};
}
