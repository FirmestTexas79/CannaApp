package cz.cannaclub.cannaapp.ui.components

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutLinearInEasing
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.clipPath
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.drawscope.withTransform
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.unit.Dp
import cz.cannaclub.cannaapp.model.MemberRank
import kotlin.math.PI
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlin.math.cos
import kotlin.math.min
import kotlin.math.sin

/**
 * Odznak ranku jako skutečná ražená mince / smaltovaný odznak — čistý, bez září a paprsků.
 * Vyšší rank = bohatší ražba, ne víc efektů:
 *
 *  Zákazník  — zelený smalt, klíček
 *  Bronzový  — bronzová mince, vroubkovaný okraj, list (1 lístek)
 *  Stříbrný  — stříbrná mince, dvojitý okraj s tečkami, list ze 3 lístků
 *  Zlatý     — zlatá mince, vroubky, vyražený vavřínový věnec, list z 5 lístků
 *  Rodina    — zelený smalt ve zlatém rámu, věnec, hvězdička nahoře, celý konopný list (7 lístků)
 *
 * Animace (jemně): nádech + výskok s dobíháním, mince se při nástupu jednou otočí,
 * lístky vyrostou postupně, občas přes minci přejede odlesk.
 * [replay] — změna hodnoty přehraje nástup (klepnutí).
 */
@Composable
fun RankEmblem(rank: MemberRank, size: Dp, modifier: Modifier = Modifier, animate: Boolean = true, replay: Int = 0) {
    val level = rank.ordinal
    val m = metal(rank)

    val pop  = remember(rank, replay) { Animatable(if (animate) 0f else 1f) }
    val flip = remember(rank, replay) { Animatable(if (animate) 0f else 1f) }
    val grow = remember(rank, replay) { Animatable(if (animate) 0f else 1f) }
    LaunchedEffect(rank, replay, animate) {
        if (!animate) return@LaunchedEffect
        pop.snapTo(0.7f)
        pop.animateTo(0.62f, tween(150, easing = FastOutLinearInEasing))          // nádech
        coroutineScope {
            launch { flip.animateTo(1f, tween(850, easing = FastOutSlowInEasing)) }
            launch { delay(250); grow.animateTo(1f, spring(dampingRatio = 0.6f, stiffness = 110f)) }
            pop.animateTo(1f, spring(dampingRatio = 0.45f, stiffness = 260f))       // výskok s dobíháním
        }
    }
    val inf = rememberInfiniteTransition(label = "coin")
    val sheen by inf.animateFloat(0f, 1f, infiniteRepeatable(tween(5200, easing = LinearEasing)), label = "sheen")

    Canvas(
        modifier = modifier
            .size(size)
            .graphicsLayer {
                scaleX = pop.value; scaleY = pop.value
                rotationY = (1f - flip.value) * -360f
                cameraDistance = 14f * density
            }
    ) {
        val c = center
        val R = min(this.size.width, this.size.height) / 2f * 0.96f
        val g = grow.value

        // stín pod mincí
        drawCircle(Color.Black.copy(alpha = 0.22f), R, c + Offset(0f, R * 0.06f))

        // okraj (vroubky u mincí)
        if (level == 1 || level == 3) {
            val n = 60
            for (i in 0 until n) {
                val a = (2 * PI * i / n).toFloat()
                drawCircle(m.edge, R * 0.04f, Offset(c.x + cos(a) * R * 0.985f, c.y + sin(a) * R * 0.985f))
            }
        }
        drawCircle(Brush.linearGradient(listOf(m.rimLight, m.rim), Offset(c.x, c.y - R), Offset(c.x, c.y + R)), R * 0.97f, c)
        // pole mince
        drawCircle(Brush.linearGradient(listOf(m.faceLight, m.face), Offset(c.x, c.y - R), Offset(c.x, c.y + R)), R * 0.84f, c)
        // vyražená linka
        drawCircle(m.engrave, R * 0.76f, c, style = Stroke(width = R * 0.018f))

        // Stříbrný: tečky v mezikruží
        if (level == 2) for (i in 0 until 32) {
            val a = (2 * PI * i / 32).toFloat()
            drawCircle(m.engrave, R * 0.016f, Offset(c.x + cos(a) * R * 0.8f, c.y + sin(a) * R * 0.8f))
        }
        // Zlatý a Rodina: vyražený věnec
        if (level >= 3) wreath(c, R * 0.66f, g, m.engrave)
        // Rodina: hvězdička nahoře
        if (level == 4) star(Offset(c.x, c.y - R * 0.66f), R * 0.09f, R * 0.04f, m.rimLight)

        // motiv uprostřed
        if (level == 0) sprout(c, R, g, m.motif)
        else cannaLeaf(c, R * (if (level >= 3) 0.82f else 1f), listOf(1, 3, 5, 7)[level - 1], g, m.motif, m.motifVein)

        // odlesk (krátce, jednou za čas)
        if (sheen < 0.22f) {
            val p = sheen / 0.22f
            val x = c.x - R * 2f + p * R * 4f
            clipPath(Path().apply { addOval(Rect(c, R * 0.97f)) }) {
                rotate(-25f, c) {
                    drawRect(
                        Brush.horizontalGradient(listOf(Color.Transparent, Color.White.copy(alpha = 0.35f), Color.Transparent), x - R * 0.25f, x + R * 0.25f),
                        topLeft = Offset(x - R * 0.25f, c.y - R * 2f), size = Size(R * 0.5f, R * 4f)
                    )
                }
            }
        }
    }
}

private data class Metal(
    val rim: Color, val rimLight: Color, val edge: Color,
    val face: Color, val faceLight: Color, val engrave: Color,
    val motif: Color, val motifVein: Color
)

private fun metal(rank: MemberRank): Metal = when (rank) {
    MemberRank.ZAKAZNIK -> Metal(Color(0xFFE9E1CB), Color(0xFFFFFBEF), Color(0xFFCFC6AE),
        Color(0xFF6E8C52), Color(0xFF8AA86C), Color(0x33FFFFFF), Color(0xFFF7F0DE), Color(0xFF6E8C52))
    MemberRank.BRONZOVY -> Metal(Color(0xFF8A5429), Color(0xFFC88A55), Color(0xFF6B3E1C),
        Color(0xFFA86B3C), Color(0xFFC6874F), Color(0xFF7A4720), Color(0xFF6B3E1C), Color(0xFFC6874F))
    MemberRank.STRIBRNY -> Metal(Color(0xFF7D848A), Color(0xFFE3E7EA), Color(0xFF5E656B),
        Color(0xFFA7AEB4), Color(0xFFD3D8DC), Color(0xFF7D848A), Color(0xFF5E656B), Color(0xFFC4CACE))
    MemberRank.ZLATY -> Metal(Color(0xFFA67C1A), Color(0xFFF1D57A), Color(0xFF86620F),
        Color(0xFFC79D2E), Color(0xFFE8C45A), Color(0xFF9A7316), Color(0xFF86620F), Color(0xFFE8C45A))
    MemberRank.RODINA -> Metal(Color(0xFFB88A22), Color(0xFFF3D88A), Color(0xFF8C6610),
        Color(0xFF2F4A28), Color(0xFF4A6B3C), Color(0xFFD4AA45), Color(0xFFE9C766), Color(0xFF2F4A28))
}

private fun DrawScope.sprout(c: Offset, R: Float, g: Float, color: Color) {
    val ground = Offset(c.x, c.y + R * 0.42f)
    val h = R * 0.7f * g
    val top = Offset(c.x, ground.y - h)
    drawPath(Path().apply { moveTo(ground.x, ground.y); quadraticBezierTo(c.x - R * 0.06f, ground.y - h * 0.5f, top.x, top.y) },
        color, style = Stroke(width = R * 0.07f, cap = StrokeCap.Round))
    drawLine(color, Offset(c.x - R * 0.28f, ground.y), Offset(c.x + R * 0.28f, ground.y), strokeWidth = R * 0.05f, cap = StrokeCap.Round)
    val ls = ((g - 0.3f) / 0.7f).coerceIn(0f, 1f)
    leaflet(top, -55f, R * 0.42f, ls, color, null)
    leaflet(top, 55f, R * 0.42f, ls, color, null)
}

private fun DrawScope.cannaLeaf(c: Offset, R: Float, leaflets: Int, grow: Float, color: Color, vein: Color) {
    val base = Offset(c.x, c.y + R * 0.36f)
    val unit = R * 0.6f
    val spec = when (leaflets) {
        1 -> listOf(0f to 1f)
        3 -> listOf(0f to 1f, -42f to 0.72f, 42f to 0.72f)
        5 -> listOf(0f to 1f, -34f to 0.8f, 34f to 0.8f, -70f to 0.5f, 70f to 0.5f)
        else -> listOf(0f to 1f, -27f to 0.84f, 27f to 0.84f, -54f to 0.64f, 54f to 0.64f, -82f to 0.42f, 82f to 0.42f)
    }
    drawLine(color, base, Offset(base.x, base.y + R * 0.26f * grow), strokeWidth = R * 0.055f, cap = StrokeCap.Round)
    spec.withIndex().reversed().forEach { (i, sp) ->
        val order = (i + 1) / 2
        val s = (grow * 1.3f - order * 0.18f).coerceIn(0f, 1f)
        leaflet(base, sp.first, unit * sp.second, s, color, vein)
    }
}

private fun DrawScope.leaflet(base: Offset, angle: Float, len: Float, scale: Float, color: Color, vein: Color?) {
    if (scale <= 0.01f) return
    val L = len * scale
    val w = L * 0.3f
    val p = Path().apply {
        moveTo(0f, 0f)
        cubicTo(w, -L * 0.2f, w * 0.85f, -L * 0.72f, 0f, -L)
        cubicTo(-w * 0.85f, -L * 0.72f, -w, -L * 0.2f, 0f, 0f)
        close()
    }
    withTransform({ translate(base.x, base.y); rotate(angle, Offset.Zero) }) {
        drawPath(p, color)
        if (vein != null) drawLine(vein.copy(alpha = 0.6f), Offset(0f, -L * 0.06f), Offset(0f, -L * 0.85f), strokeWidth = L * 0.035f, cap = StrokeCap.Round)
    }
}

private fun DrawScope.wreath(c: Offset, r: Float, g: Float, color: Color) {
    val n = 8
    for (side in listOf(-1f, 1f)) for (i in 0 until n) {
        val t = i / (n - 1f)
        val s = (g * 1.5f - t * 0.6f).coerceIn(0f, 1f)
        if (s <= 0f) continue
        val deg = 105f + t * 110f
        val a = Math.toRadians(if (side < 0) deg.toDouble() else 180.0 - deg).toFloat()
        val pos = Offset(c.x + cos(a) * r, c.y + sin(a) * r)
        val tangent = Math.toDegrees(a.toDouble()).toFloat() + (if (side < 0) 90f else -90f) + side * 22f
        val L = r * 0.2f * s
        withTransform({ translate(pos.x, pos.y); rotate(tangent, Offset.Zero) }) {
            drawPath(Path().apply {
                moveTo(0f, 0f); cubicTo(L * 0.4f, -L * 0.25f, L * 0.4f, -L * 0.8f, 0f, -L)
                cubicTo(-L * 0.4f, -L * 0.8f, -L * 0.4f, -L * 0.25f, 0f, 0f); close()
            }, color)
        }
    }
}

private fun DrawScope.star(c: Offset, outer: Float, inner: Float, color: Color) {
    val p = Path()
    for (i in 0 until 10) {
        val r = if (i % 2 == 0) outer else inner
        val a = (PI * i / 5 - PI / 2).toFloat()
        val x = c.x + cos(a) * r; val y = c.y + sin(a) * r
        if (i == 0) p.moveTo(x, y) else p.lineTo(x, y)
    }
    p.close(); drawPath(p, color)
}
