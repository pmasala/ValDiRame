using UnrealBuildTool;

public class ValDiRameEditorTarget : TargetRules
{
    public ValDiRameEditorTarget(TargetInfo Target) : base(Target)
    {
        Type = TargetType.Editor;
        DefaultBuildSettings = BuildSettingsVersion.V5;
        IncludeOrderVersion = EngineIncludeOrderVersion.Unreal5_5;
        ExtraModuleNames.Add("ValDiRame");
    }
}
