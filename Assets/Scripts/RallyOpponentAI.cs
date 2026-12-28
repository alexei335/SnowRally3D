using UnityEngine;

public class RallyOpponentAI : MonoBehaviour
{
    public Transform[] checkpoints;
    public float speed = 24f, turnSpeed = 3f, reachDistance = 8f;
    int index;
    void Update()
    {
        if (checkpoints == null || checkpoints.Length == 0) return;
        Transform point = checkpoints[index];
        Vector3 flat = point.position - transform.position; flat.y = 0;
        if (flat.magnitude < reachDistance) index = (index + 1) % checkpoints.Length;
        Quaternion wanted = Quaternion.LookRotation(flat.normalized, Vector3.up);
        transform.rotation = Quaternion.Slerp(transform.rotation, wanted, Time.deltaTime * turnSpeed);
        transform.position += transform.forward * speed * Time.deltaTime;
    }
}
