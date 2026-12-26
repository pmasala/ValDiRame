#pragma once

#include "CoreMinimal.h"
#include "GameFramework/GameModeBase.h"
#include "GameFramework/Pawn.h"
#include "Ford.h"
#include "RameGameMode.generated.h"

class UCameraComponent;
class UDirectionalLightComponent;
class UMaterialInterface;
class UProceduralMeshComponent;
class USkyLightComponent;

UCLASS()
class ARameGameMode : public AGameModeBase
{
    GENERATED_BODY()
public:
    ARameGameMode();
    virtual void InitGame(const FString& MapName, const FString& Options, FString& ErrorMessage) override;
};

// The pawn stays at the origin. Its camera follows the currently selected walker.
UCLASS()
class ARamePawn : public APawn
{
    GENERATED_BODY()
public:
    ARamePawn();
    virtual void BeginPlay() override;
    virtual void Tick(float DeltaSeconds) override;

private:
    void RefreshMotion();
    void UpdateView(float DeltaSeconds);
    void UpdateSun();

    UPROPERTY() TObjectPtr<UCameraComponent> View;
    UPROPERTY() TObjectPtr<UDirectionalLightComponent> Sun;
    UPROPERTY() TObjectPtr<USkyLightComponent> Sky;
    UPROPERTY() TObjectPtr<UProceduralMeshComponent> LandscapeMesh;
    UPROPERTY() TObjectPtr<UProceduralMeshComponent> WalkersMesh;
    UPROPERTY() TObjectPtr<UProceduralMeshComponent> MotionMesh;
    UPROPERTY() TObjectPtr<UMaterialInterface> BasePaint;
    UPROPERTY() TArray<TObjectPtr<UMaterialInterface>> Paints;

    rame::Ford Simulation;
    FVector Focus = FVector::ZeroVector;
    double Azimuth = -14;
    double Elevation = -12;
    double MotionAge = 0;
    bool bWide = false;
};
