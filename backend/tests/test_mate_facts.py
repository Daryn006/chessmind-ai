import chess

from app.coach.mate_facts import explain_checkmate, final_mate_in_line, why_move_allowed_mate
from app.pgn import parse_pgn

FOOLS = parse_pgn("1. f3 e5 2. g4 Qh4#")
SCHOLARS = parse_pgn("1. e4 e5 2. Qh5 Nc6 3. Bc4 Nf6 4. Qxf7#")


def test_fools_mate_reasons():
    facts = explain_checkmate(chess.Board(FOOLS.moves[3].fen_after))
    assert facts["mated_king"] == "white king e1"
    assert facts["checking_pieces"] == ["black queen h4"]
    assert "f2: attacked by black queen h4" in facts["king_escape_squares"]
    assert "e2: occupied by own pawn" in facts["king_escape_squares"]
    assert "d1: occupied by own queen" in facts["king_escape_squares"]
    assert facts["block"].startswith("check could only be blocked on f2 g3")
    assert "capture the queen on h4" in facts["capture"]


def test_g4_is_what_allowed_the_mate():
    before = chess.Board(FOOLS.moves[2].fen_before)
    why = why_move_allowed_mate(before, chess.Move.from_uci("g2g4"), "Qh4#")
    assert why["defences_that_existed_before"] == ["g3"]
    assert why["summary"] == "without g4, Qh4# would not be mate: white could answer g3"


def test_protected_checking_piece_next_to_king():
    facts = explain_checkmate(chess.Board(SCHOLARS.moves[6].fen_after))
    assert "f7: queen there is protected by white bishop c4" in facts["king_escape_squares"]
    assert facts["block"] == "adjacent or knight check: cannot be blocked"


def test_mate_already_threatened():
    before = chess.Board(SCHOLARS.moves[5].fen_before)
    why = why_move_allowed_mate(before, chess.Move.from_uci("g8f6"), "Qxf7#")
    assert why["summary"] == "Qxf7# was already threatened before Nf6, and Nf6 did not stop it"


def test_back_rank_mate_squares_behind_king_on_line():
    board = chess.Board("6k1/5ppp/8/8/8/8/8/3R2K1 w - - 0 1")
    board.push_san("Rd8#")
    facts = explain_checkmate(board)
    # h8 is "behind" the king on the rook's line; it must still count as attacked.
    assert "h8: attacked by white rook d8" in facts["king_escape_squares"]
    assert "g7: occupied by own pawn" in facts["king_escape_squares"]


def test_not_mate_returns_none():
    assert explain_checkmate(chess.Board()) is None
    assert final_mate_in_line(chess.Board(), ["e4", "e5"]) is None


def test_final_mate_in_line():
    board = chess.Board(FOOLS.moves[3].fen_before)
    found = final_mate_in_line(board, ["Qh4#"])
    assert found is not None and found[1] == "Qh4#" and found[0].is_checkmate()
