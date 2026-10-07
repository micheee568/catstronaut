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
 * The player: Lab Cat
 *
 * Lab Cat is drawn from the Lab Cat SVG (by the engine's `ASVGLView`). This class owns her own physics: gravity,
 * horizontal movement from the keyboard, and wrapping around the screen edges. It does NOT know about platforms:
 * landing is decided by the scene model, which sees both Lab Cat and the platforms, and then calls `jump()`.
 *
 * Coordinates: world units, y up. The node's position is the center of the sprite.
 */
@ASerializable("LabCatPlayerModel")
export class LabCatPlayerModel extends ASVGLModel2D {
    static ControlKeys = {
        Gravity: "Gravity",
        JumpSpeed: "JumpSpeed",
        MoveSpeed: "MoveSpeed",
    }

    /** The world x beyond which Lab Cat wraps to the other side of the screen (the play field is [-HalfWidth, HalfWidth]). */
    static HalfWidth = 8;
    static Size = 1.6;
    static JumpSound = "./sounds/Pop1.wav";
    static LabCatSVG: SVGLAsset;

    velocity: Vec2 = V2(0, 0);
    moveDirection: number = 0;
    lastTime?: number;

    /** Y of the bottom of Lab Cat on the previous frame; the scene model uses it to detect landings. */
    previousFeetY: number = 0;

    static SetAppState(appState: AppState) {
        appState.addSliderIfMissing(LabCatPlayerModel.ControlKeys.Gravity, 30, 5, 80, 0.5);
        appState.addSliderIfMissing(LabCatPlayerModel.ControlKeys.JumpSpeed, 16, 5, 40, 0.5);
        appState.addSliderIfMissing(LabCatPlayerModel.ControlKeys.MoveSpeed, 9, 1, 25, 0.5);
    }

    static async PreloadAssets() {
        LabCatPlayerModel.LabCatSVG = await SVGLAsset.Load("./images/svg/LabCatVectorHead.svg");
        await AudioManager.LoadSound(LabCatPlayerModel.JumpSound, LabCatPlayerModel.JumpSound);
    }

    constructor() {
        super(LabCatPlayerModel.LabCatSVG);
        this.prsa.scale = V2(LabCatPlayerModel.Size, LabCatPlayerModel.Size);
        // draw lab cat in front of the platforms
        this.zValue = 0.1;
    }

    get feetY(): number {
        return this.prsa.position.y - 0.4 * LabCatPlayerModel.Size;
    }

    resetTo(position: Vec2) {
        this.prsa.position = position.clone();
        this.velocity = V2(0, 0);
        this.moveDirection = 0;
        this.previousFeetY = this.feetY;
        this.lastTime = undefined;
    }

    jump(speed: number) {
        this.velocity.y = speed;
        // a slightly different pitch each time
        AudioManager.getSound(LabCatPlayerModel.JumpSound).rate(0.9 + Math.random() * 0.3);
        AudioManager.playSound(LabCatPlayerModel.JumpSound);
    }

    setMoveDirection(direction: number) {
        this.moveDirection = direction;
    }

    timeUpdate(t: number, ...args: any[]) {
        super.timeUpdate(t, ...args);
        const dt = (this.lastTime === undefined) ? 0 : Math.min(t - this.lastTime, 0.05); // clamp: a long pause must not teleport her
        this.lastTime = t;

        const appState = GetAppState();
        const gravity: number = appState.getState(LabCatPlayerModel.ControlKeys.Gravity);
        const moveSpeed: number = appState.getState(LabCatPlayerModel.ControlKeys.MoveSpeed);

        this.previousFeetY = this.feetY;
        this.velocity.y -= gravity * dt;
        this.velocity.x = this.moveDirection * moveSpeed;

        let position = this.prsa.position.plus(this.velocity.times(dt));
        // wrap: leaving one side brings her back on the other.
        const w = LabCatPlayerModel.HalfWidth;
        if (position.x > w) {
            position.x -= 2 * w;
        }
        if (position.x < -w) {
            position.x += 2 * w;
        }
        this.prsa.position = position;
    }
}
