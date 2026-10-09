import React from "react";
import "./Catstronaut.css";

/**
 * The parts of the Cat-stronaut interface that are drawn over or under the canvas: the instructions popup, the "?"
 * button that opens it, the game-over popup and the score line. Each one is a small function that returns React
 * elements. They hold no game state: the scene model decides which ones to show and passes in what they do when a
 * button is clicked. The popups' artwork and text are SVG images in `public/images/ui/`; only their buttons and the
 * score numbers are code. The styling is in `Catstronaut.css`.
 */

export function focusCanvas(){
    (document.querySelector(".anigraphcontainer canvas") as HTMLElement | null)?.focus();
}

export function HelpPopup(props: {onClose: ()=>void}){
    return (
        <div className="cat-popup cat-popup-help">
            <img src="./images/ui/help_popup.svg" alt="How to play"/>
            <button onClick={props.onClose}>Let's go!</button>
        </div>
    );
}

export function HelpButton(props: {onClick: ()=>void}){
    return <button className="cat-help-button" title="How to play" onClick={props.onClick}>?</button>;
}

export function GameOverPopup(props: {score: number, best: number, onRestart: ()=>void}){
    return (
        <div className="cat-popup cat-popup-gameover">
            <img src="./images/ui/game_over_popup.svg" alt="Game over"/>
            <span className="cat-popup-score">{props.score}</span>
            <span className="cat-popup-best">{props.best}</span>
            <button onClick={props.onRestart}>Restart</button>
        </div>
    );
}

export function ScoreBar(props: {score: number, best: number, ink: number}){
    return (
        <div className="cat-score">
            Score {props.score} &nbsp; Best {props.best} &nbsp; Yarn <progress value={props.ink} max={1}></progress>
        </div>
    );
}

/** Plain text shown over the game, such as "Entering The Storm". */
export function Message(props: {text: string}){
    return <div className="cat-message">{props.text}</div>;
}
