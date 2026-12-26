#pragma once

#include "Ford.h"
#include <cstdint>
#include <vector>

// The same triangles can be checked on the build host and displayed in Unreal.
// Right-handed face normals here. Reverse indices once in the Unreal adapter.
namespace rame
{
struct Vertex
{
    double x, y, z;
    Vertex operator+(Vertex q) const { return {x+q.x, y+q.y, z+q.z}; }
    Vertex operator-(Vertex q) const { return {x-q.x, y-q.y, z-q.z}; }
    Vertex operator*(double s) const { return {x*s, y*s, z*s}; }
};
inline Vertex cross(Vertex a, Vertex b)
{
    return {a.y*b.z-a.z*b.y, a.z*b.x-a.x*b.z, a.x*b.y-a.y*b.x};
}
inline double dot(Vertex a, Vertex b) { return a.x*b.x+a.y*b.y+a.z*b.z; }

enum Pigment
{
    Shade, Grass, Meadow, Straw, Sand, Water, Glint, Bark, Pine, Leaf,
    Ridge, Haze, Copper, Ink, Wool, Fur, Foam, PigmentCount
};
constexpr std::array<unsigned, PigmentCount> Palette{{
    0x39402a, 0x757139, 0x92924a, 0xdf9315, 0xb98366, 0x4e6372, 0xd88759,
    0x432d24, 0x202f25, 0x485832, 0x64636a, 0x967c74, 0xa53c21, 0x281e21,
    0xf9e6c6, 0x9f542d, 0xadcacf
}};

struct Mesh
{
    std::array<std::vector<Vertex>, PigmentCount> sections;

    void tri(Pigment paint, Vertex a, Vertex b, Vertex c)
    {
        auto& dst = sections[paint];
        dst.push_back(a);
        dst.push_back(b);
        dst.push_back(c);
    }

    // Tapered lathed shapes. Pole triangles occur once to avoid zero-area faces.
    void oval(Pigment paint, Vertex centre, Vertex radii, double yaw = 0, int sides = 8)
    {
        const double co = std::cos(yaw), si = std::sin(yaw);
        auto surface = [&](int i, int j)
        {
            const double a = Tau * i / sides;
            const double b = Tau * (j / 8.0 - 0.25);
            const double x = radii.x * std::cos(b) * std::cos(a);
            const double y = radii.y * std::cos(b) * std::sin(a);
            return centre + Vertex{x*co-y*si, x*si+y*co, radii.z * std::sin(b)};
        };
        for (int i = 0; i < sides; ++i)
            for (int j = 0; j < 4; ++j)
            {
                const auto a = surface(i,j), b = surface(i+1,j);
                const auto c = surface(i+1,j+1), d = surface(i,j+1);
                if (j != 0) tri(paint,a,b,c);
                if (j != 3) tri(paint,a,c,d);
            }
    }
};

inline Vertex soil(double x, double y) { return {x,y,terrain({x,y})}; }

inline Mesh buildValley()
{
    Mesh out;
    // A one-metre grid shares the elevation function used for feet and paws.
    for (int i = -125; i < 125; ++i)
        for (int j = -125; j < 125; ++j)
        {
            const double x = i, y = j;
            const auto a = soil(x,y), b = soil(x+1,y), c = soil(x+1,y+1), d = soil(x,y+1);
            const double field = std::sin(x*.15) + std::cos(.42*y+.07*x) + .5*std::sin(.6*x-.4*y);
            const double edge = bank({x+.5,y+.5});
            const Pigment p = edge < 1.15 ? Sand : field > .75 ? Meadow : field < -.85 ? Shade : Grass;
            out.tri(p,a,b,c);
            out.tri(p,a,c,d);
        }
    out.tri(Water,{-125,-48,0},{125,-48,0},{125,48,0});
    out.tri(Water,{-125,-48,0},{125,48,0},{-125,48,0});

    // Repeatable distribution without mutating global random state.
    std::uint32_t seed = 42077;
    auto random01 = [&]()
    {
        seed = 1664525u * seed + 1013904223u;
        return static_cast<double>(seed >> 8) / 16777216.0;
    };
    for (int i = 0; i < 370; ++i)
    {
        const double x = 236*random01()-118, y = 236*random01()-118;
        if (bank({x,y}) < 7 || (std::abs(y) < 19 && x > -23 && x < 42)) continue;
        const double h = 5+random01()*9;
        const Vertex foot = soil(x,y);
        out.oval(Bark,foot+Vertex{0,0,.37*h},{.38,.36,.52*h},0,6);
        for (int j = -1; j <= 1; ++j)
        {
            const Vertex p = foot + Vertex{j*h*.15,random01()*2-1,h*(.82-.14*std::abs(j))};
            out.oval(j == 0 ? Leaf : Pine,p,{.23*h,.28*h,.25*h},random01(),7);
        }
    }

    // The cleft faces the first bend. These peaks are outside the test area.
    for (int i = 0; i < 58; ++i)
    {
        const double angle = Tau*i/58;
        const double r = 183+random01()*72;
        const double h = (35+random01()*76)*(.3+.7*ease(std::abs(std::sin(angle))/.4));
        const Vertex base{r*std::cos(angle),r*std::sin(angle),-12};
        const Vertex summit = base + Vertex{8*random01(),11*random01(),h};
        for (int k = 0; k < 8; ++k)
        {
            const double u = Tau*k/8, v = Tau*(k+1)/8;
            out.tri((k+i)%3 == 0 ? Haze : Ridge,
                base+Vertex{52*std::cos(u),52*std::sin(u),0},
                base+Vertex{52*std::cos(v),52*std::sin(v),0},summit);
        }
    }
    return out;
}

inline Mesh buildPair(const Ford& sim)
{
    Mesh out;
    for (int i = 0; i < 2; ++i)
    {
        const auto& body = sim.bodies[i];
        const double ca = std::cos(body.yaw), sa = std::sin(body.yaw);
        const double gait = std::sin(body.stride);
        auto part = [&](Pigment p, double x, double y, double z, Vertex size)
        {
            out.oval(p,{body.xy.x+x*ca-y*sa,body.xy.y+x*sa+y*ca,sim.feet(i)+z},size,body.yaw);
        };
        if (i == 0)
        {
            for (int side : {-1,1})
            {
                part(Ink,.14*gait*side,side*.12,.43,{.114,.105,.43});
                part(Fur,-.08*gait*side,.26*side,1.10,{.09,.09,.33});
            }
            part(Copper,-.04,0,1.03,{.26,.33,.54});
            part(Sand,0,0,1.58,{.156,.15,.19});
            part(Ink,0,0,1.704,{.384,.37,.036});
            part(Bark,0,0,1.772,{.194,.19,.095});
        }
        else
        {
            part(Wool,0,0,.56,{.54,.23,.275});
            part(Fur,-.14,0,.62,{.40,.233,.245});
            part(Wool,.37,0,.68,{.26,.26,.29});
            part(Fur,.53,0,.846,{.23,.226,.226});
            part(Wool,.69,0,.78,{.176,.148,.108});
            part(Ink,.828,0,.813,{.066,.094,.066});
            for (int side : {-1,1})
            {
                part(Ink,.47,.207*side,.79,{.09,.061,.16});
                part(Ink,.709,.113*side,.907,{.032,.032,.032});
                for (int front : {-1,1})
                    part(Wool,.307*front+.10*gait*side*front,.142*side,.24,{.084,.078,.24});
            }
            part(Fur,-.563,.09*std::sin(3*sim.seconds),.61,{.241,.065,.067});
        }
    }
    return out;
}

inline Mesh buildMotion(const Ford& sim)
{
    Mesh out;
    for (const auto& ring : sim.ripples)
    {
        if (ring.age >= 1.0) continue;
        const double radius = .09+ring.age*1.35;
        auto at = [&](int k, double r)
        {
            const double a = Tau*k/24;
            return Vertex{ring.xy.x+r*std::cos(a),ring.xy.y+r*std::sin(a),.012};
        };
        for (int k = 0; k < 24; ++k)
        {
            const double r = radius+.046*(1-ring.age);
            out.tri(Foam,at(k,radius),at(k,r),at(k+1,r));
            out.tri(Foam,at(k,radius),at(k+1,r),at(k+1,radius));
        }
    }
    for (int k = -60; k < 120; ++k)
    {
        const double x = k*.95, y = river(x)+2.35*std::sin(29*x+sim.seconds*.65);
        const double w = .32+.2*std::sin(11*x+sim.seconds);
        out.tri(Glint,{x,y-w,.004},{x+.09,y,.004},{x,y+w,.004});
    }
    // A small patch near the ford. Displace tips, never roots.
    std::uint32_t seed = 937;
    auto randomOffset = [&]()
    {
        seed = 1664525u * seed + 1013904223u;
        return static_cast<double>(seed >> 8) / 16777216.0;
    };
    for (int i = 0; i < 1800; ++i)
    {
        const double x = randomOffset()*34.0-18;
        const double y = randomOffset()*36.0-18;
        if (bank({x,y}) < 1.6) continue;
        const Vertex a = soil(x,y);
        double h = .2+.095*std::sin(33*x);
        double bend = h*.54*std::sin(sim.seconds*2.7-y*.75+x*.33);
        for (const auto& actor : sim.bodies)
        {
            const Point offset = Point{x,y} - actor.xy;
            const double touch = 1-ease(offset.length()/.8);
            h *= 1-.7*touch;
            bend += (offset.y>0 ? .25 : -.25)*touch;
        }
        const auto b = a + Vertex{.02,.079,0}, c = a + Vertex{.04,bend,h};
        const Pigment blade = i%7 ? Grass : Straw;
        out.tri(blade,a,b,c);
        out.tri(blade,a,c,b);
    }
    return out;
}
}
