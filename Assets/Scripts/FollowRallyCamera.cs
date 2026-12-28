using UnityEngine;

public class FollowRallyCamera : MonoBehaviour
{
    public Transform target;
    public Vector3 offset = new Vector3(0, 4.2f, -8.5f);
    public float positionSmooth = 5f, rotationSmooth = 6f;
    void LateUpdate()
    {
        if (!target) return;
        Vector3 wanted = target.TransformPoint(offset);
        transform.position = Vector3.Lerp(transform.position, wanted, Time.deltaTime * positionSmooth);
        Quaternion look = Quaternion.LookRotation(target.position + target.forward * 5f - transform.position, Vector3.up);
        transform.rotation = Quaternion.Slerp(transform.rotation, look, Time.deltaTime * rotationSmooth);
    }
}
