using UnityEngine;

[RequireComponent(typeof(MeshFilter), typeof(MeshRenderer), typeof(MeshCollider))]
public class ProceduralSnowStage : MonoBehaviour
{
    public int segments = 180;
    public float length = 3000f, width = 12f, amplitude = 5f;
    public Material snowMaterial;

    [ContextMenu("Generate Stage")]
    public void Generate()
    {
        segments = Mathf.Max(20, segments);
        int across = 8;
        Vector3[] v = new Vector3[(segments + 1) * (across + 1)];
        Vector2[] uv = new Vector2[v.Length];
        int[] t = new int[segments * across * 6];
        for (int z = 0; z <= segments; z++)
        {
            float u = z / (float)segments;
            float bend = Mathf.Sin(u * 8.5f) * 18f + Mathf.Sin(u * 21f) * 5f;
            float rise = Mathf.Sin(u * 5f) * amplitude + Mathf.Sin(u * 17f) * 1.4f;
            for (int x = 0; x <= across; x++)
            {
                float side = (x / (float)across - .5f) * width;
                int id = z * (across + 1) + x;
                v[id] = new Vector3(bend + side, rise + Mathf.Abs(side) * .025f, u * length);
                uv[id] = new Vector2(x / (float)across, u * 80f);
            }
        }
        int k = 0;
        for (int z = 0; z < segments; z++) for (int x = 0; x < across; x++)
        {
            int a = z * (across + 1) + x, b = a + across + 1;
            t[k++] = a; t[k++] = b; t[k++] = a + 1;
            t[k++] = a + 1; t[k++] = b; t[k++] = b + 1;
        }
        Mesh m = new Mesh(); m.name = "Generated Snow Road";
        m.vertices = v; m.uv = uv; m.triangles = t; m.RecalculateNormals();
        GetComponent<MeshFilter>().sharedMesh = m;
        GetComponent<MeshCollider>().sharedMesh = m;
        if (snowMaterial) GetComponent<MeshRenderer>().sharedMaterial = snowMaterial;
    }
}
