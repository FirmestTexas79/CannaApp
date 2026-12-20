package cz.cannaclub.cannaapp.ui.user

import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.interaction.collectIsPressedAsState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.CornerSize
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.draw.rotate
import androidx.compose.ui.graphics.nativeCanvas
import androidx.compose.ui.graphics.drawscope.drawIntoCanvas
import kotlin.math.min
import androidx.compose.ui.draw.shadow
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.draw.scale
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cz.cannaclub.cannaapp.R
import cz.cannaclub.cannaapp.model.LoyaltyConfig
import cz.cannaclub.cannaapp.model.MemberRank
import cz.cannaclub.cannaapp.ui.components.CannaIcon
import cz.cannaclub.cannaapp.ui.components.RankEmblem
import cz.cannaclub.cannaapp.ui.theme.Brand
import cz.cannaclub.cannaapp.ui.theme.Forest
import cz.cannaclub.cannaapp.ui.theme.Honey
import cz.cannaclub.cannaapp.ui.theme.OnBrand
import cz.cannaclub.cannaapp.ui.theme.Paper
import cz.cannaclub.cannaapp.ui.theme.Sage
import cz.cannaclub.cannaapp.ui.theme.SageGlow
import cz.cannaclub.cannaapp.ui.theme.TextMuted
import cz.cannaclub.cannaapp.ui.theme.TextPrimary
import kotlin.math.roundToInt
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.foundation.Canvas
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Rect
import androidx.compose.ui.geometry.RoundRect
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Outline
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.PathOperation
import androidx.compose.ui.graphics.Shape
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.unit.Density
import androidx.compose.ui.unit.LayoutDirection
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.sin

/*
 * Hlavní obrazovka podle prodejny CannaClub:
 *  - šalvějové sklo výlohy (pozadí), krémové logo
 *  - obloukové výklenky s regály a teplým LED světlem (karta bodů, dlaždice Nabídka)
 *  - medové dřevo rámu dveří (hlavní tlačítko Ukázat kartičku)
 *  - limetková zeď (dlaždice Rozvoz)
 */

/** Šalvějová barva skla výlohy — pozadí za hlavní obrazovkou. */
val ShopGlass: Color get() = if (cz.cannaclub.cannaapp.ui.theme.CannaDark.on) Color(0xFF1F271D) else Color(0xFF8F9F86)
/** Medové dřevo rámu dveří. */
val ShopWood  = Color(0xFFC98B3E)
/** Limetková zeď vedle vchodu. */
val ShopLime  = Color(0xFFD3D97A)

/** Oblouk nahoře (výklenek), rovné rohy dole. */
private val ArchShape = RoundedCornerShape(CornerSize(50), CornerSize(50), CornerSize(28.dp), CornerSize(28.dp))
private val NicheShape = RoundedCornerShape(CornerSize(50), CornerSize(50), CornerSize(22.dp), CornerSize(22.dp))

/** Logo uprostřed, profil vpravo. */
@Composable
fun BrandHeader(initials: String?, onProfile: () -> Unit) {
    val ctx = androidx.compose.ui.platform.LocalContext.current
    val dark = cz.cannaclub.cannaapp.ui.theme.CannaDark.on
    Box(Modifier.fillMaxWidth().height(58.dp)) {
        // Přepínač světlá / tmavá verze (vlevo, naproti profilu)
        Box(
            modifier = Modifier
                .align(Alignment.CenterStart)
                .size(52.dp)
                .clip(CircleShape)
                .background(SageGlow)
                .border(1.dp, Sage.copy(alpha = 0.25f), CircleShape)
                .clickable { cz.cannaclub.cannaapp.ui.theme.ThemePrefs.set(ctx, if (dark) "light" else "dark") },
            contentAlignment = Alignment.Center
        ) {
            CannaIcon(if (dark) R.drawable.ic_sun else R.drawable.ic_moon, tint = Sage, size = 24.dp,
                contentDescription = if (dark) "Světlý vzhled" else "Tmavý vzhled")
        }
        Image(
            painter            = painterResource(R.drawable.canna_wordmark),
            contentDescription = "CannaClub",
            modifier           = Modifier.align(Alignment.Center).height(36.dp),
            // v tmavé verzi krémové logo (jako nápis na skle prodejny)
            colorFilter        = if (cz.cannaclub.cannaapp.ui.theme.CannaDark.on)
                androidx.compose.ui.graphics.ColorFilter.tint(OnBrand) else null
        )
        if (initials != null) Box(
            modifier = Modifier
                .align(Alignment.CenterEnd)
                .size(52.dp)
                .clip(CircleShape)
                .background(SageGlow)
                .border(1.dp, Sage.copy(alpha = 0.25f), CircleShape)
                .clickable(onClick = onProfile),
            contentAlignment = Alignment.Center
        ) {
            Text(initials.ifBlank { "?" }, style = MaterialTheme.typography.titleLarge.copy(fontWeight = FontWeight.SemiBold), color = Sage)
        }
    }
}

/**
 * Karta bodů jako velký zelený kruh přes skoro celou šířku:
 * nahoře "Ahoj, jméno · rank", uprostřed velká animovaná medaile, pod ní body a text.
 * Tlačítko "Odměny a rank" sedí na spodním okraji kruhu (napůl venku) — je hodně vidět.
 * V prázdných rozích kolem kruhu jemné konopné lístky.
 */
@Composable
fun ArchPointsCard(points: Int, totalPoints: Int, loyalty: LoyaltyConfig, onRewards: () -> Unit, greeting: String = "") {
    val animated = remember { Animatable(points.toFloat()) }
    LaunchedEffect(points) { animated.animateTo(points.toFloat(), tween(1100, easing = FastOutSlowInEasing)) }
    val rank = MemberRank.forPoints(totalPoints)
    val bonus = loyalty.bonusFor(rank)
    var replay by remember { mutableStateOf(0) }
    val leafColor = Sage.copy(alpha = if (cz.cannaclub.cannaapp.ui.theme.CannaDark.on) 0.35f else 0.22f)

    Box(
        contentAlignment = Alignment.TopCenter,
        modifier = Modifier
            .fillMaxWidth()
            .drawBehind {
                // jemné lístky v rozích kolem kruhu
                val w = size.width
                val d = min(w, size.height)
                cornerSprig(Offset(d * 0.07f, d * 0.08f), 135f, d * 0.13f, leafColor)
                cornerSprig(Offset(w - d * 0.07f, d * 0.08f), 225f, d * 0.13f, leafColor)
                cornerSprig(Offset(d * 0.06f, d * 0.9f), 45f, d * 0.11f, leafColor)
                cornerSprig(Offset(w - d * 0.06f, d * 0.9f), 315f, d * 0.11f, leafColor)
            }
    ) {
        BoxWithConstraints(Modifier.fillMaxWidth(), contentAlignment = Alignment.TopCenter) {
            val dia = maxWidth * 0.97f
            Box(
                modifier = Modifier
                    .size(dia)
                    .clip(CircleShape)
                    .background(Brush.verticalGradient(listOf(Color(0xFF6A8A4C), Brand, Forest)))
                    .drawBehind {
                        val cc = center
                        drawCircle(Brush.radialGradient(listOf(Honey.copy(alpha = 0.32f), Color.Transparent), cc, size.width * 0.36f), size.width * 0.36f, cc)
                        drawCircle(Color(0x33F7F0DE), size.width / 2 - 3.dp.toPx(), cc, style = androidx.compose.ui.graphics.drawscope.Stroke(1.5.dp.toPx()))
                    }
                    .clickable(onClick = onRewards)
            ) {
                // Pozdrav prohnutý do oblouku podél horního okraje (patkové písmo značky)
                val ctx = androidx.compose.ui.platform.LocalContext.current
                val serif = remember { androidx.core.content.res.ResourcesCompat.getFont(ctx, R.font.playfair_display) }
                val title = listOfNotNull(greeting.takeIf { it.isNotBlank() }, rank.label).joinToString(" · ")
                androidx.compose.foundation.Canvas(Modifier.matchParentSize()) {
                    val r = size.width / 2f
                    val textR = r * 0.79f
                    val sweep = 150f
                    val path = android.graphics.Path().apply {
                        addArc(android.graphics.RectF(center.x - textR, center.y - textR, center.x + textR, center.y + textR), 270f - sweep / 2, sweep)
                    }
                    val paint = android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG).apply {
                        color = android.graphics.Color.argb(240, 247, 240, 222)
                        textSize = 21.sp.toPx()
                        typeface = serif
                        textAlign = android.graphics.Paint.Align.CENTER
                        letterSpacing = 0.04f
                    }
                    val arcLen = (2 * Math.PI * textR * sweep / 360f).toFloat()
                    paint.textAlign = android.graphics.Paint.Align.LEFT
                    val tw = paint.measureText(title)
                    drawIntoCanvas { it.nativeCanvas.drawTextOnPath(title, path, ((arcLen - tw) / 2f).coerceAtLeast(0f), 0f, paint) }
                }
                // Medaile přesně uprostřed kruhu
                RankEmblem(
                    rank = rank, size = dia * 0.43f, replay = replay,
                    modifier = Modifier
                        .align(Alignment.Center)
                        .clickable(interactionSource = remember { MutableInteractionSource() }, indication = null) { replay++ }
                )
                // Body pod medailí
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    modifier = Modifier.align(Alignment.BottomCenter).padding(bottom = dia * 0.115f, start = dia * 0.2f, end = dia * 0.2f)
                ) {
                    Row(verticalAlignment = Alignment.Bottom) {
                        Text(
                            text  = animated.value.roundToInt().toString(),
                            style = MaterialTheme.typography.displayLarge.copy(fontSize = 44.sp, lineHeight = 46.sp),
                            color = OnBrand
                        )
                        Spacer(Modifier.width(5.dp))
                        Text("bodů", style = MaterialTheme.typography.bodyLarge, color = OnBrand.copy(alpha = 0.75f), modifier = Modifier.padding(bottom = 7.dp))
                    }
                }
            }
            // Tlačítko na spodním okraji kruhu — i s tím, co si za body můžu vzít
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .padding(top = dia - 32.dp)
                    .shadow(10.dp, RoundedCornerShape(24.dp))
                    .clip(RoundedCornerShape(24.dp))
                    .background(Brush.horizontalGradient(listOf(Color(0xFFF3D58C), Honey)))
                    .clickable(onClick = onRewards)
                    .padding(start = 18.dp, end = 22.dp, top = 10.dp, bottom = 10.dp)
            ) {
                CannaIcon(R.drawable.ic_gift, tint = Color(0xFF2B1B0C), size = 24.dp)
                Spacer(Modifier.width(12.dp))
                Column {
                    Text("Odměny a rank", style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold), color = Color(0xFF2B1B0C))
                    Text(nextRewardText(points, totalPoints, loyalty), style = MaterialTheme.typography.bodySmall, color = Color(0xFF4A3017), maxLines = 1)
                }
            }
        }
    }
}

/** Snítka konopných lístků do rohu (jemná dekorace). */
private fun androidx.compose.ui.graphics.drawscope.DrawScope.cornerSprig(base: Offset, angle: Float, len: Float, color: Color) {
    val spec = listOf(0f to 1f, -30f to 0.78f, 30f to 0.78f, -60f to 0.52f, 60f to 0.52f)
    rotate(angle, base) {
        spec.forEach { (a, k) ->
            rotate(a, base) {
                val L = len * k; val w = L * 0.3f
                val p = androidx.compose.ui.graphics.Path().apply {
                    moveTo(base.x, base.y)
                    cubicTo(base.x + w, base.y - L * 0.2f, base.x + w * 0.8f, base.y - L * 0.7f, base.x, base.y - L)
                    cubicTo(base.x - w * 0.8f, base.y - L * 0.7f, base.x - w, base.y - L * 0.2f, base.x, base.y)
                    close()
                }
                drawPath(p, color)
            }
        }
    }
}

/**
 * Hlavní akce u pokladny jako členská kartička: medové dřevo (rám dveří prodejny) s jemnými léty,
 * vlevo bílý lístek s čárovým kódem vykresleným z členského čísla, vedle číslo, vpravo šipka.
 */
@Composable
fun ShowCardBig(ready: Boolean, onClick: () -> Unit, code: String = "") {
    val interaction = remember { MutableInteractionSource() }
    val pressed by interaction.collectIsPressedAsState()
    val ink = Color(0xFF2B1B0C)
    Row(
        verticalAlignment = Alignment.CenterVertically,
        modifier = Modifier
            .fillMaxWidth()
            .scale(if (pressed) 0.98f else 1f)
            .shadow(6.dp, RoundedCornerShape(22.dp))
            .clip(RoundedCornerShape(22.dp))
            .background(Brush.linearGradient(listOf(Color(0xFFDDA45A), ShopWood, Color(0xFFAF7330))))
            .drawBehind {
                // léta dřeva
                for (i in 0 until 7) {
                    val y = size.height * (0.12f + i * 0.13f)
                    val path = androidx.compose.ui.graphics.Path().apply {
                        moveTo(0f, y)
                        cubicTo(size.width * 0.3f, y - 6f + i % 3 * 4f, size.width * 0.6f, y + 7f - i % 2 * 6f, size.width, y + 2f)
                    }
                    drawPath(path, Color(0x14000000), style = androidx.compose.ui.graphics.drawscope.Stroke(1.2f))
                }
            }
            .clickable(interactionSource = interaction, indication = null, onClick = onClick)
            .padding(start = 12.dp, end = 12.dp, top = 12.dp, bottom = 12.dp)
    ) {
        // lístek s čárovým kódem
        Box(
            modifier = Modifier
                .size(width = 78.dp, height = 52.dp)
                .rotate(-4f)
                .shadow(3.dp, RoundedCornerShape(8.dp))
                .clip(RoundedCornerShape(8.dp))
                .background(Color(0xFFFFFCF5))
                .padding(horizontal = 7.dp, vertical = 7.dp)
        ) {
            androidx.compose.foundation.Canvas(Modifier.fillMaxSize()) {
                val digits = code.filter { it.isDigit() }.ifEmpty { "290000000000" }
                // pruhy odvozené z čísla (náhled — skutečný kód je ve kartičce)
                val bars = buildList {
                    add(1); add(1)
                    digits.forEach { ch -> val d = ch - '0'; add(1 + d % 3); add(1 + (d / 3) % 2) }
                    add(1); add(1)
                }
                val unit = size.width / bars.sum()
                var x = 0f
                bars.forEachIndexed { i, w ->
                    if (i % 2 == 0) drawRect(ink, Offset(x, 0f), androidx.compose.ui.geometry.Size(w * unit * 0.9f, size.height))
                    x += w * unit
                }
            }
        }
        Spacer(Modifier.width(14.dp))
        Column(Modifier.weight(1f)) {
            Text("Ukázat kartičku", style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.Bold), color = ink)
            Text(
                text  = if (ready && code.isNotBlank()) code.chunked(4).joinToString(" ") else "Kartička se připravuje…",
                style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.Medium, letterSpacing = 1.sp,
                    fontFamily = androidx.compose.ui.text.font.FontFamily.Monospace),
                color = Color(0xFF4A3017)
            )
            Text("Naskenují ti ji u pokladny", style = MaterialTheme.typography.bodySmall, color = Color(0xFF4A3017))
        }
        Box(Modifier.size(42.dp).clip(CircleShape).background(ink), contentAlignment = Alignment.Center) {
            CannaIcon(R.drawable.ic_chevron_right, tint = Color(0xFFF7E6C8), size = 22.dp)
        }
    }
}

/** Nabídka a Rozvoz — dvě čistá tlačítka vedle sebe. */
@Composable
fun NicheTiles(onProducts: () -> Unit, onDelivery: () -> Unit) {
    Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
        QuickButton("Nabídka", "Produkty", R.drawable.ic_leaf, Sage, Color.White, onProducts, Modifier.weight(1f))
        QuickButton("Rozvoz", "Přes Wolt", R.drawable.ic_bike, Color(0xFF009DE0), Color.White, onDelivery, Modifier.weight(1f))
    }
}

@Composable
private fun QuickButton(title: String, subtitle: String, icon: Int, bubble: Color, iconTint: Color, onClick: () -> Unit, modifier: Modifier) {
    val interaction = remember { MutableInteractionSource() }
    val pressed by interaction.collectIsPressedAsState()
    Row(
        verticalAlignment = Alignment.CenterVertically,
        modifier = modifier
            .scale(if (pressed) 0.97f else 1f)
            .clip(RoundedCornerShape(20.dp))
            .background(Paper)
            .border(1.dp, cz.cannaclub.cannaapp.ui.theme.BorderSoft, RoundedCornerShape(20.dp))
            .clickable(interactionSource = interaction, indication = null, onClick = onClick)
            .padding(horizontal = 12.dp, vertical = 12.dp)
    ) {
        Box(Modifier.size(42.dp).clip(RoundedCornerShape(13.dp)).background(bubble), contentAlignment = Alignment.Center) {
            CannaIcon(icon, tint = iconTint, size = 22.dp)
        }
        Spacer(Modifier.width(10.dp))
        Column(Modifier.weight(1f)) {
            Text(title, style = MaterialTheme.typography.titleMedium.copy(fontWeight = FontWeight.SemiBold), color = TextPrimary, maxLines = 1)
            Text(subtitle, style = MaterialTheme.typography.bodySmall, color = TextMuted, maxLines = 1)
        }
    }
}
