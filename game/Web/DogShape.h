#pragma once
namespace trail {
// Dimensions relative to the original Saint Bernard. Half axle spacing,
// stance width and shoulder height are shared by the gait and the mesh.
struct DogShape {
    float scale, axle, stance, height, head, snout, stride, draft, pace;
    int coat, trim, sock, ear, collar;
};
// Uniform transform from Mirtilla's authored rig to the world, about the feet.
constexpr float MirtillaScale=1.20f;
constexpr DogShape breeds[]={
    {.46f*MirtillaScale,.278f,.125f,.539f,1.19f,.308f,.49f,.193f,5.6f,0x554341,0xb49b87,0x68534d,0x382a2b,0x251f24},
    {.60f,.298f,.130f,.522f,1.12f,.331f,.61f,.249f,6.6f,0xe79a48,0xffdb94,0xffcd83,0xc67332,0x216961},
    {.55f,.342f,.131f,.481f,1.02f,.366f,.57f,.214f,7.2f,0x382a29,0xfff0d7,0xfff1de,0x7d351d,0x257285},
    {.79f,.315f,.144f,.559f,1.01f,.309f,.81f,.348f,8.2f,0xe7e6df,0xfff9ef,0xf8f4ec,0xfff5df,0x984922},
    {.74f,.358f,.121f,.578f,.94f,.388f,.80f,.329f,7.6f,0x302d37,0xf4eee1,0xeee7db,0x25212b,0x963b33},
    {1,.318f,.143f,.558f,1,.302f,1,.48f,8.4f,0xac5a36,0xffebcc,0xffedcf,0x522d25,0xa93824}
};
inline int chosenDog=5;
inline const DogShape& dogShape(){return breeds[chosenDog];}
}
