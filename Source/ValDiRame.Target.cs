using UnrealBuildTool;

public class ValDiRameTarget : TargetRules
{
    public ValDiRameTarget(TargetInfo Target) : base(Target)
    {
        Type = TargetType.Game;
        DefaultBuildSettings = BuildSettingsVersion.V5;
        IncludeOrderVersion = EngineIncludeOrderVersion.Unreal5_5;
        ExtraModuleNames.Add("ValDiRame");
    }
}
