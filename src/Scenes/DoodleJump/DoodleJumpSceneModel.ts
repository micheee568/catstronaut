import React from "react";
import {ASceneModel2D} from "../../anigraph/starter/Scene2D/ASceneModel2D";
import {AppState, GetAppState, V2} from "../../anigraph";
import {LabCatPlayerModel, PlatformFieldModel} from "./nodes";

/**
 * # The Doodle Jump scene model
 *
 * Holds the game rules that involve *several* nodes: landing (player vs. platforms), the camera following the
 * player, the score, and game over. Everything a single node does by itself (gravity, wrapping, sliding) lives in
 * that node's own class.
 *
 * Per frame (`timeUpdate`): update the nodes, check for a landing, move the camera up, recycle platforms, check
 * for game over.
 */
export class DoodleJumpSceneModel extends ASceneModel2D{
    player!: LabCatPlayerModel;
    field!: PlatformFieldModel;

    /** Highest height reached this game (the score), and the best over all games. */
    score: number = 0;
    best: number = 0;
    gameOver: boolean = false;

    /** Held-key state, so pressing left then right (and releasing one) behaves sensibly. */
    leftHeld = false;
    rightHeld = false;

    /** 1st: controls and the score display under the canvas. */
    initAppState(appState: AppState){
        super.initAppState(appState);
        LabCatPlayerModel.SetAppState(appState);
        // Custom content for the area below the canvas. It re-renders when `appState.updateComponents()` is called.
        appState.setReactGUIBottomContentFunction(()=>React.createElement(
            "div", {style: {padding: "6px 12px", fontSize: "1.2rem"}},
            this.gameOver
                ? `Game over! Score ${this.score} (best ${this.best}). Press R or Space to restart.`
                : `Score ${this.score}   Best ${this.best}   (←/→ or A/D to move)`
        ));
    }

    /** 2nd: load files. */
    async PreloadAssets(): Promise<void> {
        await super.PreloadAssets();
        await LabCatPlayerModel.PreloadAssets();
    }

    /** 3rd: build the scene. */
    async initScene(){
        this.field = new PlatformFieldModel();
        this.player = new LabCatPlayerModel();
        this.addNode(this.field);
        this.addNode(this.player);
        this.restart();
    }

    /** Starts a new game. */
    restart(){
        this.gameOver = false;
        this.score = 0;
        this.leftHeld = this.rightHeld = false;
        // The pan/zoom mode may have turned the camera transform into a Mat3; PRSA is needed to move it.
        this.cameraModel.convertTransformToPRSA();
        this.cameraModel.prsa.position = V2(0, 0);
        this.field.reset();
        // Start just above the starting platform (its top is at StartPlatformY + 0.25) so she falls onto it and bounces.
        this.player.resetTo(V2(0, PlatformFieldModel.StartPlatformY + 1.5));
        GetAppState().updateComponents();
    }

    /** The world y of the bottom edge of the screen (the camera is centered; it sees `sceneScale` up and down). */
    get viewBottom(): number {
        return this.cameraModel.prsa.position.y - this.sceneScale;
    }

    /** Called every frame by the controller. */
    timeUpdate(t: number){
        if(this.gameOver){ return; }
        this.player.timeUpdate(t);
        this.field.timeUpdate(t);

        this.checkLanding();

        // Camera: only ever moves up, and follows once Lab Cat passes the middle of the screen.
        const camera = this.cameraModel.prsa;
        if(this.player.prsa.position.y > camera.position.y){
            camera.position = V2(0, this.player.prsa.position.y);
        }

        this.field.recycleBelow(this.viewBottom);

        // Score = height climbed (rounded down to whole units).
        const height = Math.max(this.score, Math.floor(camera.position.y));
        if(height !== this.score){
            this.score = height;
            this.best = Math.max(this.best, this.score);
            GetAppState().updateComponents();
        }

        if(this.player.feetY < this.viewBottom){
            this.gameOver = true;
            GetAppState().updateComponents();
        }
    }

    /**
     * Lab Cat lands when she is falling and her feet moved from above a platform's top to below it this frame while
     * she overlaps it horizontally. (Comparing with the previous frame stops her from tunneling through.)
     */
    checkLanding(){
        const player = this.player;
        if(player.velocity.y >= 0){ return; }
        const x = player.prsa.position.x;
        const jumpSpeed: number = GetAppState().getState(LabCatPlayerModel.ControlKeys.JumpSpeed);
        for(const p of this.field.platforms){
            if(!p.visible){ continue; }
            const crossed = player.previousFeetY >= p.top && player.feetY <= p.top;
            if(crossed && x >= p.left && x <= p.right){
                const speed = p.behavior.onLand(p, player, jumpSpeed);
                if(speed !== null){ player.jump(speed); }
                return;
            }
        }
    }

    /** Recomputes the direction from which arrow keys are held. */
    updateDirection(){
        this.player.setMoveDirection((this.rightHeld ? 1 : 0) - (this.leftHeld ? 1 : 0));
    }

    onKeyDown(key: string){
        switch(key.toLowerCase()){
            case "arrowleft": case "a": this.leftHeld = true; break;
            case "arrowright": case "d": this.rightHeld = true; break;
            case "r": case " ": this.restart(); return;
        }
        this.updateDirection();
    }

    onKeyUp(key: string){
        switch(key.toLowerCase()){
            case "arrowleft": case "a": this.leftHeld = false; break;
            case "arrowright": case "d": this.rightHeld = false; break;
        }
        this.updateDirection();
    }
}
