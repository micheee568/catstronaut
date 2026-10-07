import {
    AppState,
    ASerializable,
    ASVGLModel2D,
    GetAppState,
    SVGLAsset,
    V2,
    Vec2
} from "../../../anigraph";
import {AudioManager} from "../../../anigraph/audio/AAudioManager";

/**
 * # The player: Lab Cat
 *
 * Lab Cat is drawn from the Lab Cat SVG (by the engine's `ASVGLView`). This class owns her own physics: gravity,
 * horizontal movement from the keyboard, and wrapping around the screen edges. It does NOT know about platforms:
 * landing is decided by the scene model, which sees both Lab Cat and the platforms, and then calls `jump()`.
 *
 * Coordinates: world units, y up. The node's position is the center of the sprite.
 */
@ASerializable("LabCatPlayerModel")
export class LabCatPlayerModel extends ASVGLModel2D{
    /** Names of this node's control-panel entries. */
    static ControlKeys = {
        Gravity: "CatstronautGravity",
        JumpSpeed: "CatstronautJumpSpeed",
        MoveSpeed: "CatstronautMoveSpeed",
    }

    /** The world x beyond which Lab Cat wraps to the other side of the screen (the play field is [-HalfWidth, HalfWidth]). */
    static HalfWidth = 8;

    /** Width of the sprite in world units. The SVG is normalized to unit width, so this is also its scale. */
    static Size = 1.6;

    /** Name (and path, relative to public/) of the sound played on every jump. */
    static JumpSound = "./sounds/Pop1.wav";

    /** The Lab Cat graphic, loaded once by `PreloadAssets()`. */
    static LabCatSVG: SVGLAsset;

    /** Velocity in world units per second. The scene model never edits this directly: it calls `jump()`. */
    velocity: Vec2 = V2(0, 0);

    /** -1 = moving left, 0 = still, 1 = moving right. Set from the keyboard through `setMoveDirection`. */
    moveDirection: number = 0;

    /** Time of the previous frame, for computing `dt`. */
    lastTime?: number;

    /** Y of the bottom of Lab Cat on the previous frame; the scene model uses it to detect landings. */
    previousFeetY: number = 0;

    /**
     * Adds the physics sliders. The scene model calls this from `initAppState` (controls must exist before the
     * control panel is first drawn). With the defaults, a jump rises v²/(2g) = 16²/(2*30) ≈ 4.3 world units.
     */
    static SetAppState(appState: AppState){
        appState.addSliderIfMissing(LabCatPlayerModel.ControlKeys.Gravity, 30, 5, 80, 0.5);
        appState.addSliderIfMissing(LabCatPlayerModel.ControlKeys.JumpSpeed, 16, 5, 40, 0.5);
        appState.addSliderIfMissing(LabCatPlayerModel.ControlKeys.MoveSpeed, 9, 1, 25, 0.5);
    }

    /** Loads the Lab Cat SVG and the jump sound. The scene model calls this from its `PreloadAssets`. */
    static async PreloadAssets(){
        LabCatPlayerModel.LabCatSVG = await SVGLAsset.Load("./images/svg/LabCatVectorHead.svg");
        await AudioManager.LoadSound(LabCatPlayerModel.JumpSound, LabCatPlayerModel.JumpSound);
    }

    /** Model classes must be constructible with no arguments. Call `PreloadAssets()` first. */
    constructor(){
        super(LabCatPlayerModel.LabCatSVG);
        this.prsa.scale = V2(LabCatPlayerModel.Size, LabCatPlayerModel.Size);
        // Draw Lab Cat in front of the platforms (higher zValue = in front).
        this.zValue = 0.1;
    }

    /** The y of the bottom of Lab Cat's sprite. The SVG is about 0.81 as tall as it is wide and centered on the node. */
    get feetY(): number {
        return this.prsa.position.y - 0.4*LabCatPlayerModel.Size;
    }

    /** Puts Lab Cat at `position` and stops her. Used when (re)starting a game. */
    resetTo(position: Vec2){
        this.prsa.position = position.clone();
        this.velocity = V2(0, 0);
        this.moveDirection = 0;
        this.previousFeetY = this.feetY;
        this.lastTime = undefined;
    }

    /** Launches Lab Cat upward at `speed` (world units per second) and plays the jump sound. */
    jump(speed: number){
        this.velocity.y = speed;
        // A slightly different pitch each time (rate 0.9 to 1.2) keeps the repeated pop from getting dull.
        // (Browsers stay silent until the first click or key press.)
        AudioManager.getSound(LabCatPlayerModel.JumpSound).rate(0.9 + Math.random()*0.3);
        AudioManager.playSound(LabCatPlayerModel.JumpSound);
    }

    /** Sets the horizontal direction from the keyboard: -1, 0 or 1. */
    setMoveDirection(direction: number){
        this.moveDirection = direction;
    }

    /** Applies gravity and horizontal motion, and wraps around the screen edges. */
    timeUpdate(t: number, ...args: any[]){
        super.timeUpdate(t, ...args);
        const dt = (this.lastTime === undefined) ? 0 : Math.min(t - this.lastTime, 0.05); // clamp: a long pause must not teleport her
        this.lastTime = t;

        const appState = GetAppState();
        const gravity: number = appState.getState(LabCatPlayerModel.ControlKeys.Gravity);
        const moveSpeed: number = appState.getState(LabCatPlayerModel.ControlKeys.MoveSpeed);

        this.previousFeetY = this.feetY;
        this.velocity.y -= gravity*dt;
        this.velocity.x = this.moveDirection*moveSpeed;

        let position = this.prsa.position.plus(this.velocity.times(dt));
        // Wrap: leaving one side brings her back on the other.
        const w = LabCatPlayerModel.HalfWidth;
        if(position.x > w){ position.x -= 2*w; }
        if(position.x < -w){ position.x += 2*w; }
        this.prsa.position = position;
    }
}
