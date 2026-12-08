import { Chess, type Square } from 'chess.js'
import type { Game, Review } from './api'

type Action =
  | { kind: 'navigate'; ply: number }
  | { kind: 'answer'; text: string }
  | { kind: 'explain' | 'best' }
  | { kind: 'variation'; pgn: string; san: string; fen: string }

const numbers = ['ноль', 'один', 'два', 'три', 'четыре', 'пять', 'шесть', 'семь', 'восемь']
const files: Record<string, string> = { а: 'a', б: 'b', бэ: 'b', ц: 'c', цэ: 'c', д: 'd', дэ: 'd', е: 'e', э: 'e', ф: 'f', эф: 'f', ж: 'g', жэ: 'g', гэ: 'g', аш: 'h' }
const pieces: Record<string, string> = { конь: 'N', конем: 'N', ферзь: 'Q', ферзем: 'Q', король: 'K', королем: 'K', слон: 'B', слоном: 'B', ладья: 'R', ладьей: 'R', пешка: '', пешкой: '' }

function candidateNotation(raw: string) {
  let words = raw.replace(/^(?:пойти|сыграть|сыграл[аи]?)\s+/, '').replace(/[?!.,]+$/, '').trim()
  const tokens = words.split(/[\s-]+/)
  const piece = pieces[tokens[0]]
  if (piece !== undefined) {
    tokens.shift()
    if (tokens[0] === 'на') tokens.shift()
    words = tokens.join(' ')
  }
  const square = words.match(/^([a-hа-я]+)[\s-]*(\d|[а-я]+)$/)
  if (square) {
    const file = files[square[1]] ?? square[1]
    const rank = numbers.indexOf(square[2])
    words = file + (rank > 0 ? rank : square[2])
  }
  return (piece ?? '') + words
}

export function coachAction(input: string, game: Game, ply: number, review: Review | null): Action {
  const query = input.toLowerCase().replace(/ё/g, 'е').trim().replace(/[?.!]+$/, '').trim()
  const answer = (text: string): Action => ({ kind: 'answer', text })
  const navigate = (next: number): Action => next >= 0 && next <= game.moves.length
    ? { kind: 'navigate', ply: next }
    : answer('Вы на границе партии.')
  if (/^(назад|предыдущий ход)$/.test(query)) return navigate(ply - 1)
  if (/^(вперед|дальше|следующий ход)$/.test(query)) return navigate(ply + 1)
  if (/^(в начало|начало|начальная позиция)$/.test(query)) return navigate(0)
  if (/^(в конец|конец|конец партии)$/.test(query)) return navigate(game.moves.length)
  const numbered = query.match(/^(?:перейди на |перейти на |покажи )?ход\s+(\d+|[а-я]+)(?:\s+(белых|черных))?$/)
  if (numbered) {
    const n = Number(numbered[1]) || numbers.indexOf(numbered[1])
    const found = game.moves.find(m => m.move_number === n && (!numbered[2] || m.color === (numbered[2] === 'черных' ? 'black' : 'white')))
    return found ? navigate(found.ply) : answer('Такого хода в партии нет.')
  }
  if (/ферз[ья]/.test(query) && /потер|потеря|взял|взят|съел/.test(query)) {
    const side = /бел/.test(query) ? 'w' : /черн/.test(query) ? 'b' : null
    const captures = game.moves.filter(m => {
      if (!m.san.includes('x')) return false
      const victim = new Chess(m.fen_before).get(m.uci.slice(2, 4) as Square)
      return victim?.type === 'q' && (!side || side === victim.color)
    })
    if (captures.length === 1) return navigate(captures[0].ply)
    if (captures.length > 1) return answer('В партии несколько взятий ферзя: ' + captures.map(m => m.move_number + (m.color === 'white' ? '. ' : '… ') + m.san).join(', ') + '. Укажите номер хода и цвет.')
    return answer('В записи партии такого взятия ферзя нет.')
  }
  if (/^(?:следующая |первая )?(?:ошибка|критический момент)$/.test(query)) {
    if (!review) return answer('Сначала запустите анализ партии для поиска ошибок.')
    const moments = [...review.critical_moments].sort((a, b) => a - b)
    const next = moments.find(p => query.startsWith('следующ') ? p > ply : true)
    return next ? navigate(next) : answer('Подходящих критических моментов нет.')
  }
  const squareQuestion = query.match(/^(?:кто (защищает|атакует)|чем (защищено|атаковано)) (?:поле )?([a-h][1-8])$/)
  if (squareQuestion) {
    const board = new Chess(game.moves.find(m => m.ply === ply)?.fen_after ?? game.start_fen)
    const square = squareQuestion[3] as Square
    const occupant = board.get(square)
    const position = ply ? 'После выбранного хода. ' : 'В начальной позиции. '
    if (!occupant) {
      const white = board.attackers(square, 'w').join(', ') || 'нет'
      const black = board.attackers(square, 'b').join(', ') || 'нет'
      return answer(position + 'Поле ' + square + ' пусто. Белые контролируют его с полей: ' + white + '. Чёрные: ' + black + '.')
    }
    const defend = (squareQuestion[1] || squareQuestion[2]).startsWith('защищ')
    const enemy = occupant.color === 'w' ? 'b' : 'w'
    const sources = board.attackers(square, defend ? occupant.color : enemy)
    const status = defend ? 'Фигуру защищают с полей' : 'Фигуру атакуют с полей'
    return answer(position + square + '. ' + status + ': ' + (sources.join(', ') || 'нет') + '.')
  }
  if (/лучший ход|как (?:было )?(?:лучше|надо) (?:пойти|сыграть)/.test(query)) return { kind: 'best' }
  if (/почему|объясни/.test(query)) return { kind: 'explain' }
  const variant = query.match(/^(?:(?:а )?что(?: будет| было бы)?[, ]+если(?: бы)?(?: я)?\s+)(.+)$/)
  if (!variant) return answer('Попробуйте «ход 2 чёрных», «объясни ход» или «что если Nf3».')
  const before = game.moves.find(m => m.ply === ply)?.fen_before ?? game.start_fen
  const board = new Chess(before)
  const candidate = candidateNotation(variant[1]).replace(/[+#]$/, '').toLowerCase().replace(/0/g, 'o')
  const matches = board.moves({ verbose: true }).filter(move =>
    [move.san.replace(/[+#]$/, '').toLowerCase(), move.lan].includes(candidate))
  if (matches.length !== 1) return answer('Не удалось определить легальный ход. Введите его в нотации SAN (Nf3) или координатами (g1f3).')
  const move = board.move(matches[0].san)
  return { kind: 'variation', pgn: board.pgn(), san: move.san, fen: before }
}
