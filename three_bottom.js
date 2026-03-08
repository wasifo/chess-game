function resetGame() {
  game.board = createInitialBoard();
  game.turn = "w";
  game.castling = { wK: true, wQ: true, bK: true, bQ: true };
  game.enPassant = null;
  game.halfmove = 0;
  game.fullmove = 1;

  ui.selected = null;
  ui.legalMoves = [];
  ui.lastMove = null;
  ui.botThinking = false;
  ui.winner = null;

  sync3DPieces();
  updateHighlights();

  updateLabels("Your move");
}

create3DBoard();
sync3DPieces();
attachInput();
updateLabels("Your move");
animate();
