#include "FordMesh.h"
#include <iostream>
#include <stdexcept>

namespace
{
std::size_t checkMesh(const rame::Mesh& mesh)
{
    std::size_t count = 0;
    for (const auto& points : mesh.sections)
    {
        if (points.size()%3) throw std::runtime_error("Partial triangle");
        for (std::size_t k = 0; k < points.size(); k+=3)
        {
            const auto normal = cross(points[k+1]-points[k],points[k+2]-points[k]);
            if (!std::isfinite(dot(normal,normal)) || dot(normal,normal) < 1e-22)
                throw std::runtime_error("Invalid triangle");
            ++count;
        }
    }
    if (!count) throw std::runtime_error("Missing mesh");
    return count;
}
}
int main()
{
    const auto scene = rame::buildValley();
    const auto faces = checkMesh(scene);
    if (scene.sections[rame::Water].size() != 6 || faces < 125000)
        throw std::runtime_error("Missing surface");
    std::cout << faces << " static triangles\n";
    rame::Ford sim;
    sim.bodies[0].xy = {0, 7};
    sim.bodies[1].xy = {0, 9};
    bool foundRing = false;
    for (int i = 0; i < 200; ++i)
    {
        sim.advance({{0,-1}},0.05);
        checkMesh(rame::buildPair(sim));
        const auto effects = rame::buildMotion(sim);
        checkMesh(effects);
        foundRing |= !effects.sections[rame::Foam].empty();
    }
    if (!foundRing) throw std::runtime_error("Missing contact rings");
    std::cout << "PASS 200 dynamic frames with two walkers, grass and surface ripples\n";
}
