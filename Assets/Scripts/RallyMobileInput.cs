using UnityEngine;

public class RallyMobileInput : MonoBehaviour
{
    public static RallyMobileInput Instance { get; private set; }
    public float Steering { get; private set; }
    public float Throttle { get; private set; }
    public float Brake { get; private set; }
    public bool Handbrake { get; private set; }

    void Awake() { Instance = this; }
    public void SetSteering(float value) { Steering = Mathf.Clamp(value, -1f, 1f); }
    public void SetThrottle(bool value) { Throttle = value ? 1f : 0f; }
    public void SetBrake(bool value) { Brake = value ? 1f : 0f; }
    public void SetHandbrake(bool value) { Handbrake = value; }
    void OnDestroy() { if (Instance == this) Instance = null; }
}
