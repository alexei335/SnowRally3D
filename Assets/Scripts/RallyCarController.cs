using UnityEngine;

[RequireComponent(typeof(Rigidbody))]
public class RallyCarController : MonoBehaviour
{
    [Header("Wheel colliders: FL, FR, RL, RR")]
    public WheelCollider[] wheels = new WheelCollider[4];
    public Transform[] wheelMeshes = new Transform[4];
    public float motorTorque = 1500f, brakeTorque = 3200f, handbrakeTorque = 5200f;
    public float maxSteerAngle = 30f, downforce = 45f;
    public float centerOfMassDrop = 0.45f;
    Rigidbody rb;
    float steer, throttle, brake;
    bool handbrake;

    void Awake()
    {
        rb = GetComponent<Rigidbody>();
        rb.centerOfMass += Vector3.down * centerOfMassDrop;
        rb.interpolation = RigidbodyInterpolation.Interpolate;
    }

    void Update()
    {
        steer = Input.GetAxis("Horizontal");
        throttle = Mathf.Max(0, Input.GetAxis("Vertical"));
        brake = Mathf.Max(0, -Input.GetAxis("Vertical"));
        handbrake = Input.GetKey(KeyCode.Space);

        if (RallyMobileInput.Instance != null)
        {
            steer = RallyMobileInput.Instance.Steering;
            throttle = RallyMobileInput.Instance.Throttle;
            brake = RallyMobileInput.Instance.Brake;
            handbrake = RallyMobileInput.Instance.Handbrake;
        }
        UpdateWheelVisuals();
    }

    void FixedUpdate()
    {
        if (wheels == null || wheels.Length < 4) return;
        wheels[0].steerAngle = steer * maxSteerAngle;
        wheels[1].steerAngle = steer * maxSteerAngle;
        float torque = throttle * motorTorque;
        for (int i = 0; i < 4; i++) wheels[i].motorTorque = torque * (i < 2 ? 0.35f : 0.65f);
        float normalBrake = brake * brakeTorque;
        for (int i = 0; i < 4; i++) wheels[i].brakeTorque = normalBrake + ((handbrake && i >= 2) ? handbrakeTorque : 0);
        rb.AddForce(-transform.up * downforce * rb.velocity.magnitude);
    }

    void UpdateWheelVisuals()
    {
        if (wheelMeshes == null || wheels == null) return;
        for (int i = 0; i < Mathf.Min(wheels.Length, wheelMeshes.Length); i++)
        {
            if (!wheels[i] || !wheelMeshes[i]) continue;
            wheels[i].GetWorldPose(out Vector3 p, out Quaternion q);
            wheelMeshes[i].SetPositionAndRotation(p, q);
        }
    }
}
