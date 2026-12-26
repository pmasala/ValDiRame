#pragma once
#include "../../Engine3D/include/engine3d/Turn.h"
namespace trail {
// Animation channels and contact history belong to the quadruped rig.
struct Turn : engine3d::Turn<rame::Point> {
    float lead=0, curve=0, swing=0, brace=0, pivot=0, spin=0;
    struct Paw {
        rame::Point anchor{},release{};
        float x=0,y=0,z=0;
        bool planted=false;
    } paw[4];
};
}
