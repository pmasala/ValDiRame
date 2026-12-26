#include "RameGameMode.h"

#include "Camera/CameraComponent.h"
#include "Components/DirectionalLightComponent.h"
#include "Components/SceneComponent.h"
#include "Components/SkyAtmosphereComponent.h"
#include "Components/SkyLightComponent.h"
#include "Engine/World.h"
#include "GameFramework/PlayerController.h"
#include "GameFramework/PlayerStart.h"
#include "InputCoreTypes.h"
#include "Materials/MaterialInstanceDynamic.h"
#include "Materials/MaterialInterface.h"
#include "ProceduralMeshComponent.h"
#include "UObject/ConstructorHelpers.h"
#include "FordMesh.h"

namespace
{
FVector ToCentimetres(rame::Vertex P)
{
    return FVector(P.x * 100, P.y * 100, P.z * 100);
}

void Submit(UProceduralMeshComponent* Target, const rame::Mesh& Geometry,
            const TArray<TObjectPtr<UMaterialInterface>>& Materials)
{
    // Only the two small moving batches change. The terrain is uploaded once.
    for (int32 Section = 0; Section < rame::PigmentCount; ++Section)
    {
        const auto& Points = Geometry.sections[Section];
        if (Points.empty())
        {
            if (Target->GetNumSections() > Section && Target->GetProcMeshSection(Section)
                && Target->GetProcMeshSection(Section)->ProcVertexBuffer.Num() > 0)
                Target->ClearMeshSection(Section);
            continue;
        }
        const int32 Count = static_cast<int32>(Points.size());
        TArray<FVector> Positions, Normals;
        TArray<int32> Indices;
        Positions.Reserve(Count);
        Normals.Reserve(Count);
        Indices.Reserve(Count);
        for (int32 I = 0; I < Count; I += 3)
        {
            const FVector A = ToCentimetres(Points[I]);
            const FVector B = ToCentimetres(Points[I+1]);
            const FVector C = ToCentimetres(Points[I+2]);
            const FVector N = FVector::CrossProduct(B-A,C-A).GetSafeNormal();
            Positions.Add(A); Positions.Add(B); Positions.Add(C);
            Indices.Add(I); Indices.Add(I+2); Indices.Add(I+1);
            Normals.Add(N); Normals.Add(N); Normals.Add(N);
        }
        const TArray<FVector2D> UV;
        const TArray<FColor> Colors;
        const TArray<FProcMeshTangent> Tangents;
        Target->CreateMeshSection(Section,Positions,Indices,Normals,UV,UV,UV,UV,Colors,Tangents,false);
        Target->SetMaterial(Section,Materials[Section]);
    }
}
}

ARameGameMode::ARameGameMode()
{
    DefaultPawnClass = ARamePawn::StaticClass();
}

void ARameGameMode::InitGame(const FString& MapName, const FString& Options, FString& ErrorMessage)
{
    Super::InitGame(MapName,Options,ErrorMessage);
    // Engine/Maps/Entry does not require a project-specific binary map.
    if (ErrorMessage.IsEmpty())
        GetWorld()->SpawnActor<APlayerStart>(FVector::ZeroVector, FRotator::ZeroRotator);
}

ARamePawn::ARamePawn()
{
    PrimaryActorTick.bCanEverTick = true;
    SetRootComponent(CreateDefaultSubobject<USceneComponent>(TEXT("Origin")));
    View = CreateDefaultSubobject<UCameraComponent>(TEXT("FollowCamera"));
    View->SetupAttachment(GetRootComponent());
    View->bUsePawnControlRotation = false;
    LandscapeMesh = CreateDefaultSubobject<UProceduralMeshComponent>(TEXT("Ford"));
    WalkersMesh = CreateDefaultSubobject<UProceduralMeshComponent>(TEXT("Walkers"));
    MotionMesh = CreateDefaultSubobject<UProceduralMeshComponent>(TEXT("ReedsAndWater"));
    for (UProceduralMeshComponent* Part : {LandscapeMesh.Get(), WalkersMesh.Get(), MotionMesh.Get()})
    {
        Part->SetupAttachment(GetRootComponent());
        Part->SetCollisionEnabled(ECollisionEnabled::NoCollision);
    }
    MotionMesh->SetCastShadow(false);

    auto* Atmosphere = CreateDefaultSubobject<USkyAtmosphereComponent>(TEXT("Atmosphere"));
    Atmosphere->SetupAttachment(GetRootComponent());
    Sun = CreateDefaultSubobject<UDirectionalLightComponent>(TEXT("Sun"));
    Sun->SetupAttachment(GetRootComponent());
    Sun->SetMobility(EComponentMobility::Movable);
    Sky = CreateDefaultSubobject<USkyLightComponent>(TEXT("Sky"));
    Sky->SetupAttachment(GetRootComponent());
    Sky->SetMobility(EComponentMobility::Movable);

    auto* Moon = CreateDefaultSubobject<UDirectionalLightComponent>(TEXT("Fill"));
    Moon->SetupAttachment(GetRootComponent());
    Moon->SetMobility(EComponentMobility::Movable);
    Moon->SetRelativeRotation(FRotator(-55,18,0));
    Moon->SetCastShadows(false);
    Moon->SetLightColor(FLinearColor(.51f,.64f,1.f));
    Moon->SetIntensity(.75f);

    static ConstructorHelpers::FObjectFinder<UMaterialInterface> Paint(
        TEXT("/Engine/BasicShapes/BasicShapeMaterial.BasicShapeMaterial"));
    BasePaint = Paint.Object;
}

void ARamePawn::BeginPlay()
{
    Super::BeginPlay();
    SetActorLocationAndRotation(FVector::ZeroVector,FRotator::ZeroRotator);
    Sun->SetAtmosphereSunLight(true);
    Sky->SetRealTimeCaptureEnabled(true);
    UpdateSun();

    TArray<FMaterialParameterInfo> Vectors;
    TArray<FGuid> Ids;
    if (BasePaint) BasePaint->GetAllVectorParameterInfo(Vectors,Ids);
    if (Vectors.IsEmpty())
        UE_LOG(LogTemp, Warning, TEXT("ValDiRame: no BasicShapeMaterial colour parameter found"));
    for (unsigned Hex : rame::Palette)
    {
        auto* Paint = BasePaint ? UMaterialInstanceDynamic::Create(BasePaint,this) : nullptr;
        if (Paint && !Vectors.IsEmpty())
        {
            const FColor RGB(static_cast<uint8>(Hex >> 16),static_cast<uint8>(Hex >> 8),static_cast<uint8>(Hex));
            Paint->SetVectorParameterValue(Vectors[0].Name,FLinearColor::FromSRGBColor(RGB));
        }
        Paints.Add(Paint);
    }
    Submit(LandscapeMesh,rame::buildValley(),Paints);
    RefreshMotion();
    UpdateView(0);
    if (APlayerController* PC = Cast<APlayerController>(GetController()))
    {
        PC->SetInputMode(FInputModeGameOnly());
        PC->bShowMouseCursor = false;
    }
    UE_LOG(LogTemp,Display,TEXT("ValDiRame: ford scene initialized"));
}

void ARamePawn::RefreshMotion()
{
    Submit(WalkersMesh,rame::buildPair(Simulation),Paints);
    Submit(MotionMesh,rame::buildMotion(Simulation),Paints);
}

void ARamePawn::UpdateView(float DeltaSeconds)
{
    const int I = Simulation.current;
    const auto& Body = Simulation.bodies[I];
    const double Height = FMath::Max(45.0,Simulation.feet(I)*100 + (I == 0 ? 116.0 : 79.0));
    const FVector Target(Body.xy.x*100,Body.xy.y*100,Height);
    Focus = DeltaSeconds > 0 ? FMath::VInterpTo(Focus,Target,DeltaSeconds,9.0f) : Target;
    const FRotator Rotation(Elevation,Azimuth,0);
    FVector Eye = Focus - Rotation.Vector() * (bWide ? 1130.0 : 465.0);
    const double Floor = rame::terrain({Eye.X*.01,Eye.Y*.01});
    Eye.Z = FMath::Max(Eye.Z,FMath::Max(0.0,Floor)*100+45);
    View->SetWorldLocationAndRotation(Eye,(Focus-Eye).Rotation());
    View->SetFieldOfView(bWide ? 78.0f : 71.0f);
}

void ARamePawn::UpdateSun()
{
    const double Altitude = std::sin((Simulation.hour - 6)*rame::Tau/24);
    Sun->SetWorldRotation(FRotator(-15.0*(Simulation.hour - 6),-8.0,0));
    Sun->SetIntensity(static_cast<float>(7.0*rame::ease(Altitude/.19)));
    Sun->SetLightColor(FLinearColor::LerpUsingHSV(FLinearColor(1.f,.50f,.24f),
        FLinearColor(1.f,.96f,.9f),static_cast<float>(rame::ease(Altitude/.58))));
}

void ARamePawn::Tick(float DeltaSeconds)
{
    Super::Tick(DeltaSeconds);
    auto* PC = Cast<APlayerController>(GetController());
    if (!PC) return;

    double DX = 0, DY = 0;
    PC->GetInputMouseDelta(DX,DY);
    auto Axis = [PC](const FKey& Positive, const FKey& Negative)
    {
        return double(PC->IsInputKeyDown(Positive)) - double(PC->IsInputKeyDown(Negative));
    };
    Azimuth += DX*.17 + 90*DeltaSeconds*Axis(EKeys::Right,EKeys::Left);
    Elevation = FMath::Clamp(Elevation-DY*.14,-56.0,6.0);
    if (PC->WasInputKeyJustPressed(EKeys::V)) bWide = !bWide;
    if (PC->WasInputKeyJustPressed(EKeys::R))
    {
        Simulation = rame::Ford{};
        Azimuth = -14;
        Elevation = -12;
        bWide = false;
        UpdateView(0);
    }
    const double Angle = Azimuth*rame::Tau/360;
    const double Forward = Axis(EKeys::W,EKeys::S), Right = Axis(EKeys::D,EKeys::A);
    rame::Input Command;
    Command.direction = {Forward*std::cos(Angle)-Right*std::sin(Angle),
                         Forward*std::sin(Angle)+Right*std::cos(Angle)};
    Command.run = PC->IsInputKeyDown(EKeys::LeftShift);
    Command.switchRole = PC->WasInputKeyJustPressed(EKeys::C);
    Command.toggleWait = PC->WasInputKeyJustPressed(EKeys::Q);
    Command.call = PC->WasInputKeyJustPressed(EKeys::E);
    Simulation.advance(Command,DeltaSeconds,PC->IsInputKeyDown(EKeys::T) ? 180.0 : 1.0);
    UpdateView(DeltaSeconds);
    UpdateSun();
    MotionAge += DeltaSeconds;
    if (MotionAge >= 1.0/30)
    {
        MotionAge = std::fmod(MotionAge,1.0/30);
        RefreshMotion();
    }
}
