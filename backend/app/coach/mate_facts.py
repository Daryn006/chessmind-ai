"""Why a position is checkmate, and why the played move allowed it.

Computed with python-chess so the coach can explain the mechanism of a mate
("the king has no free square, the check cannot be blocked") without guessing
board geometry.
"""

import chess

from .board_facts import PIECE_NAMES, color_name


def _piece_at(board: chess.Board, sq: int) -> str:
    p = board.piece_at(sq)
    return f"{color_name(p.color)} {PIECE_NAMES[p.piece_type]} {chess.square_name(sq)}"


def _attackers(board: chess.Board, color: chess.Color, sq: int) -> list[str]:
    return [_piece_at(board, a) for a in sorted(board.attackers(color, sq))]


def explain_checkmate(board: chess.Board) -> dict | None:
    """Reasons why the side to move is checkmated; None if it is not checkmate."""
    if not board.is_checkmate():
        return None
    defender = board.turn
    attacker = not defender
    king = board.king(defender)

    # Squares "behind" the king on a checking line count as attacked, so look
    # at attacks with the king lifted off the board.
    no_king = board.copy(stack=False)
    no_king.remove_piece_at(king)

    escapes = []
    for sq in sorted(chess.SquareSet(chess.BB_KING_ATTACKS[king])):
        name = chess.square_name(sq)
        piece = board.piece_at(sq)
        if piece and piece.color == defender:
            escapes.append(f"{name}: occupied by own {PIECE_NAMES[piece.piece_type]}")
            continue
        by = _attackers(no_king, attacker, sq)
        if piece:  # enemy piece the king cannot take because it is protected
            escapes.append(f"{name}: {PIECE_NAMES[piece.piece_type]} there is protected by " + ", ".join(by))
        else:
            escapes.append(f"{name}: attacked by " + ", ".join(by))

    checkers = sorted(board.checkers())
    result = {
        "mated_king": f"{color_name(defender)} king {chess.square_name(king)}",
        "checking_pieces": [_piece_at(board, c) for c in checkers],
        "king_escape_squares": escapes,
    }
    if len(checkers) == 1:
        c = checkers[0]
        between = list(chess.SquareSet(chess.between(c, king)))
        if between:
            names = " ".join(chess.square_name(s) for s in sorted(between))
            result["block"] = f"check could only be blocked on {names}, but no {color_name(defender)} piece can move there"
        else:
            result["block"] = "adjacent or knight check: cannot be blocked"
        result["capture"] = (
            f"no {color_name(defender)} piece can capture the {PIECE_NAMES[board.piece_type_at(c)]} "
            f"on {chess.square_name(c)} (the king cannot take it either)"
        )
    else:
        result["block"] = "double check: only a king move could help, and none is available"
    return result


def why_move_allowed_mate(board_before: chess.Board, played: chess.Move, mate_san: str) -> dict | None:
    """If the opponent's mate in one only works because of `played`, say what defence existed before.

    Method: in the position before the played move, pretend the mover passes
    (null move) and let the opponent play the same mating move. If that is not
    mate, the defences that existed then are what the played move gave up.
    """
    if board_before.is_check():
        return None  # a null move would be illegal
    b = board_before.copy(stack=False)
    b.push(chess.Move.null())
    try:
        mate_move = b.parse_san(mate_san)
    except ValueError:
        return {
            "summary": f"{mate_san} only became possible because of {board_before.san(played)}",
        }
    b.push(mate_move)
    if b.is_checkmate():
        return {
            "summary": (
                f"{mate_san} was already threatened before {board_before.san(played)}, "
                f"and {board_before.san(played)} did not stop it"
            )
        }
    defences = [b.san(m) for m in b.legal_moves][:3]
    return {
        "summary": (
            f"without {board_before.san(played)}, {mate_san} would not be mate: "
            f"{color_name(b.turn)} could answer " + " or ".join(defences)
        ),
        "defences_that_existed_before": defences,
    }


def final_mate_in_line(board: chess.Board, sans: list[str]) -> tuple[chess.Board, str] | None:
    """Play a SAN line from `board`; if it ends in checkmate, return (final board, mating SAN)."""
    b = board.copy(stack=False)
    last = None
    for san in sans:
        try:
            mv = b.parse_san(san)
        except ValueError:
            return None
        last = san
        b.push(mv)
    if last and b.is_checkmate():
        return b, last
    return None
