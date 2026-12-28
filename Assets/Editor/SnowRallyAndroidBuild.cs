#if UNITY_EDITOR
using System.IO;
using UnityEditor;
using UnityEditor.Build.Reporting;
using UnityEngine;

public static class SnowRallyAndroidBuild
{
    public static void Build()
    {
        const string scenePath = "Assets/Scenes/SnowRallyDemo.unity";
        if (!File.Exists(scenePath))
            SnowRallyEditor.CreateDemo();

        EditorBuildSettings.scenes = new[]
        {
            new EditorBuildSettingsScene(scenePath, true)
        };

        PlayerSettings.companyName = "Snow Rally Studio";
        PlayerSettings.productName = "Snow Rally 3D";
        PlayerSettings.bundleVersion = "0.1.0";
        PlayerSettings.SetApplicationIdentifier(BuildTargetGroup.Android, "com.snowrally3d.game");
        PlayerSettings.defaultInterfaceOrientation = UIOrientation.LandscapeLeft;
        PlayerSettings.Android.targetArchitectures = AndroidArchitecture.ARM64;
        PlayerSettings.SetScriptingBackend(BuildTargetGroup.Android, ScriptingImplementation.IL2CPP);
        EditorUserBuildSettings.buildAppBundle = false;

        Directory.CreateDirectory("Build/Android");
        var options = new BuildPlayerOptions
        {
            scenes = new[] { scenePath },
            locationPathName = "Build/Android/SnowRally3D.apk",
            target = BuildTarget.Android,
            options = BuildOptions.None
        };
        BuildReport report = BuildPipeline.BuildPlayer(options);
        if (report.summary.result != BuildResult.Succeeded)
            throw new System.Exception("Android build failed: " + report.summary.result);
        Debug.Log("Snow Rally APK created: " + options.locationPathName);
    }
}
#endif
