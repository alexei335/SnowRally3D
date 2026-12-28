#if UNITY_EDITOR
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.UI;

public static class SnowRallyEditor
{
    [MenuItem("Snow Rally/Create Demo Scene")]
    public static void CreateDemo()
    {
        EditorSceneManager.NewScene(NewSceneSetup.DefaultGameObjects);
        var stage = new GameObject("Snow Stage");
        var road = stage.AddComponent<ProceduralSnowStage>();
        road.Generate();

        var car = GameObject.CreatePrimitive(PrimitiveType.Cube);
        car.name = "Rally Car Prototype";
        car.transform.position = new Vector3(0, 2, 8);
        car.transform.localScale = new Vector3(1.9f, .65f, 4f);
        var body = car.AddComponent<Rigidbody>(); body.mass = 1250;
        var controller = car.AddComponent<RallyCarController>();
        controller.wheels = new WheelCollider[4];
        controller.wheelMeshes = new Transform[4];
        for (int i = 0; i < 4; i++)
        {
            var w = new GameObject("WheelCollider " + i);
            w.transform.SetParent(car.transform);
            w.transform.localPosition = new Vector3(i % 2 == 0 ? -.9f : .9f, -.3f, i < 2 ? 1.25f : -1.25f);
            var wc = w.AddComponent<WheelCollider>(); wc.radius = .38f; wc.suspensionDistance = .22f;
            controller.wheels[i] = wc;
        }
        var cam = new GameObject("Rally Camera").AddComponent<Camera>();
        cam.transform.position = car.transform.position + new Vector3(0, 4, -8);
        var follow = cam.gameObject.AddComponent<FollowRallyCamera>(); follow.target = car.transform;
        new GameObject("Mobile Input").AddComponent<RallyMobileInput>();
        var canvasObj = new GameObject("Mobile UI", typeof(Canvas), typeof(CanvasScaler), typeof(GraphicRaycaster));
        var canvas = canvasObj.GetComponent<Canvas>(); canvas.renderMode = RenderMode.ScreenSpaceOverlay;
        var scaler = canvasObj.GetComponent<CanvasScaler>(); scaler.uiScaleMode = CanvasScaler.ScaleMode.ScaleWithScreenSize;
        AddButton(canvasObj.transform, "LEFT", new Vector2(.12f,.18f), new Vector2(110,110), RallyTouchButton.Control.SteerLeft);
        AddButton(canvasObj.transform, "RIGHT", new Vector2(.25f,.18f), new Vector2(110,110), RallyTouchButton.Control.SteerRight);
        AddButton(canvasObj.transform, "GAS", new Vector2(.84f,.18f), new Vector2(150,150), RallyTouchButton.Control.Throttle);
        AddButton(canvasObj.transform, "BRAKE", new Vector2(.66f,.18f), new Vector2(130,130), RallyTouchButton.Control.Brake);
        var es = new GameObject("EventSystem");
        es.AddComponent<UnityEngine.EventSystems.EventSystem>();
        es.AddComponent<UnityEngine.EventSystems.StandaloneInputModule>();
        EditorSceneManager.SaveScene(UnityEditor.SceneManagement.EditorSceneManager.GetActiveScene(), "Assets/Scenes/SnowRallyDemo.unity");
        Selection.activeGameObject = car;
        Debug.Log("Snow Rally demo scene created. Assign wheel colliders and add steering UI before playtesting.");
    }

    static void AddButton(Transform parent, string label, Vector2 anchor, Vector2 size, RallyTouchButton.Control control)
    {
        var go = new GameObject(label, typeof(RectTransform), typeof(Image), typeof(Button));
        go.transform.SetParent(parent, false);
        var rt = go.GetComponent<RectTransform>(); rt.anchorMin = anchor; rt.anchorMax = anchor; rt.anchoredPosition = Vector2.zero; rt.sizeDelta = size;
        var image = go.GetComponent<Image>(); image.color = new Color(.15f,.2f,.25f,.7f);
        var textGo = new GameObject("Label", typeof(RectTransform), typeof(Text));
        textGo.transform.SetParent(go.transform, false);
        var t = textGo.GetComponent<Text>(); t.text = label; t.alignment = TextAnchor.MiddleCenter; t.color = Color.white; t.font = Resources.GetBuiltinResource<Font>("Arial.ttf");
        var tr = textGo.GetComponent<RectTransform>(); tr.anchorMin = Vector2.zero; tr.anchorMax = Vector2.one; tr.offsetMin = Vector2.zero; tr.offsetMax = Vector2.zero;
        go.AddComponent<RallyTouchButton>().control = control;
    }
}
#endif
