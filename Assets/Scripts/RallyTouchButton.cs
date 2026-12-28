using UnityEngine;
using UnityEngine.EventSystems;

public class RallyTouchButton : MonoBehaviour, IPointerDownHandler, IPointerUpHandler, IPointerExitHandler
{
    public enum Control { Throttle, Brake, Handbrake, SteerLeft, SteerRight }
    public Control control;
    RallyMobileInput input;
    void Start() { input = FindObjectOfType<RallyMobileInput>(); }
    public void OnPointerDown(PointerEventData e) { Apply(true); }
    public void OnPointerUp(PointerEventData e) { Apply(false); }
    public void OnPointerExit(PointerEventData e) { Apply(false); }
    void Apply(bool pressed)
    {
        if (!input) return;
        switch (control)
        {
            case Control.Throttle: input.SetThrottle(pressed); break;
            case Control.Brake: input.SetBrake(pressed); break;
            case Control.Handbrake: input.SetHandbrake(pressed); break;
            case Control.SteerLeft: input.SetSteering(pressed ? -1f : 0f); break;
            case Control.SteerRight: input.SetSteering(pressed ? 1f : 0f); break;
        }
    }
}
