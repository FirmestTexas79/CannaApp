package cz.cannaclub.cannaapp.ui.user

import androidx.annotation.DrawableRes
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.foundation.clickable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.graphics.lerp
import cz.cannaclub.cannaapp.ui.components.RankEmblem
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.PathEffect
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import cz.cannaclub.cannaapp.R
import cz.cannaclub.cannaapp.model.LoyaltyConfig
import cz.cannaclub.cannaapp.model.MemberRank
import cz.cannaclub.cannaapp.ui.components.CannaIcon
import cz.cannaclub.cannaapp.ui.components.IconBubble
import cz.cannaclub.cannaapp.ui.components.RankBadge
import cz.cannaclub.cannaapp.ui.components.SectionLabel
import cz.cannaclub.cannaapp.ui.components.color
import cz.cannaclub.cannaapp.ui.theme.BorderNormal
import cz.cannaclub.cannaapp.ui.theme.BorderSoft
import cz.cannaclub.cannaapp.ui.theme.Brand
import cz.cannaclub.cannaapp.ui.theme.CardDefault
import cz.cannaclub.cannaapp.ui.theme.Forest
import cz.cannaclub.cannaapp.ui.theme.Honey
import cz.cannaclub.cannaapp.ui.theme.OnBrand
import cz.cannaclub.cannaapp.ui.theme.Paper
import cz.cannaclub.cannaapp.ui.theme.Sage
import cz.cannaclub.cannaapp.ui.theme.SageGlow
import cz.cannaclub.cannaapp.ui.theme.TextFaint
import cz.cannaclub.cannaapp.ui.theme.TextMuted
import cz.cannaclub.cannaapp.ui.theme.TextPrimary

data class ShopItem(
    @DrawableRes val icon: Int,
    val name: String,
    val pointsCost: Int,
    /** Od jakého ranku se odměna odemkne. */
    val rank: MemberRank = MemberRank.ZAKAZNIK
)

/** Ikona odměny podle klíče z config/rewards (stejné klíče jako ve webovém adminu). */
fun rewardIcon(key: String): Int = when (key) {
    "preroll" -> R.drawable.ic_preroll
    "bud"     -> R.drawable.ic_bud
    "cube"    -> R.drawable.ic_cube
    "leaf"    -> R.drawable.ic_leaf
    "bag"     -> R.drawable.ic_bag
    "sparkle" -> R.drawable.ic_sparkle
    else      -> R.drawable.ic_gift
}

// ── Výchozí ceník odměn (než ho obsluha upraví ve webovém adminu) ──
val shopItems = listOf(
    ShopItem(R.drawable.ic_gift, "Papírky dle výběru", 100),
    ShopItem(R.drawable.ic_gift, "Zapalovač", 150),
    ShopItem(R.drawable.ic_cube, "Drtička Bulldog", 300, MemberRank.BRONZOVY),
    ShopItem(R.drawable.ic_leaf, "CBD čaj", 400, MemberRank.BRONZOVY),
    ShopItem(R.drawable.ic_leaf, "CBD med", 550, MemberRank.STRIBRNY),
    ShopItem(R.drawable.ic_bud, "1 g kytek dle výběru", 650, MemberRank.STRIBRNY),
    ShopItem(R.drawable.ic_leaf, "CBD olej 10 %", 1400, MemberRank.ZLATY),
    ShopItem(R.drawable.ic_bud, "3 g kytek dle výběru", 1800, MemberRank.ZLATY),
    ShopItem(R.drawable.ic_bag, "Klobouk Bulldog", 2200, MemberRank.RODINA),
    ShopItem(R.drawable.ic_leaf, "CBD olej 20 %", 3500, MemberRank.RODINA),
)

/** Celý ceník odměn: z config/rewards, jinak výchozí; seřazený od nejlevnější. */
fun rewardList(loyalty: LoyaltyConfig): List<ShopItem> = loyalty.rewards
    .map { r ->
        ShopItem(rewardIcon(r.icon), r.name, r.cost,
            MemberRank.entries.firstOrNull { it.name == r.rank } ?: MemberRank.ZAKAZNIK)
    }
    .ifEmpty { shopItems }
    .sortedBy { it.pointsCost }

/** Odměny, které už zákazník svým rankem odemkl. */
fun unlockedRewards(loyalty: LoyaltyConfig, totalPoints: Int): List<ShopItem> {
    val rank = MemberRank.forPoints(totalPoints)
    return rewardList(loyalty).filter { it.rank.ordinal <= rank.ordinal }
}

/** Text pod body: kolik chybí do nejbližší odemčené odměny. */
fun nextRewardText(points: Int, totalPoints: Int, loyalty: LoyaltyConfig): String {
    val list = unlockedRewards(loyalty, totalPoints)
    val next = list.firstOrNull { it.pointsCost > points }
    val canTake = list.count { it.pointsCost <= points }
    return when {
        next == null && canTake > 0 -> "Můžeš si vzít jakoukoli odměnu"
        next == null -> "Sbírej body za každý nákup"
        canTake > 0 -> "Na $canTake ${if (canTake == 1) "odměnu" else if (canTake < 5) "odměny" else "odměn"} už máš · do další chybí ${next.pointsCost - points} b"
        else -> "Do odměny „${next.name}“ chybí ${next.pointsCost - points} b"
    }
}

/**
 * Odměny — jeden přehledný seznam:
 *  1. Kolik mám bodů + jednou větou, co z toho plyne
 *  2. Seznam odměn (co si můžu vzít je zelené, u ostatních kolik chybí)
 *  3. Odměny vyšších ranků (zamčené)
 *  4. Velká odměna jako cíl (malá karta)
 *  5. Rank: jedna karta, cesta ranků vodorovně
 */
@Composable
fun RewardsSheet(
    currentPoints: Int,
    totalPoints: Int,
    loyalty: LoyaltyConfig = LoyaltyConfig(),
    onClose: () -> Unit = {}
) {
    // Všechna písma v odměnách o 20 % větší (čitelnost) — rozložení a ikony zůstávají
    val d = androidx.compose.ui.platform.LocalDensity.current
    androidx.compose.runtime.CompositionLocalProvider(
        androidx.compose.ui.platform.LocalDensity provides androidx.compose.ui.unit.Density(d.density, d.fontScale * 1.2f)
    ) {
        RewardsSheetContent(currentPoints, totalPoints, loyalty, onClose)
    }
}

@Composable
private fun RewardsSheetContent(
    currentPoints: Int,
    totalPoints: Int,
    loyalty: LoyaltyConfig,
    onClose: () -> Unit
) {
    val currentRank = MemberRank.forPoints(totalPoints)
    val all         = rewardList(loyalty)
    val unlocked    = all.filter { it.rank.ordinal <= currentRank.ordinal }
    val canTake     = unlocked.count { it.pointsCost <= currentPoints }
    val next        = unlocked.firstOrNull { it.pointsCost > currentPoints }
    val locked      = all.filter { it.rank.ordinal > currentRank.ordinal }.groupBy { it.rank }.toSortedMap()

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .verticalScroll(rememberScrollState())
            .navigationBarsPadding()
            .padding(horizontal = 20.dp)
            .padding(top = 4.dp, bottom = 32.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Text("Odměny", style = MaterialTheme.typography.headlineLarge, color = TextPrimary, modifier = Modifier.weight(1f))
            Text(
                text     = "Máš ${formatPoints(currentPoints)} b",
                style    = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                color    = Sage,
                modifier = Modifier
                    .clip(RoundedCornerShape(20.dp))
                    .background(SageGlow)
                    .padding(horizontal = 12.dp, vertical = 6.dp)
            )
            Spacer(Modifier.width(10.dp))
            // Zavřít — pro ty, kdo nevědí, že se dá stáhnout dolů
            Box(
                modifier = Modifier
                    .size(40.dp)
                    .clip(RoundedCornerShape(50))
                    .background(CardDefault)
                    .clickable(onClick = onClose),
                contentAlignment = Alignment.Center
            ) { CannaIcon(id = R.drawable.ic_close, tint = TextPrimary, size = 18.dp, contentDescription = "Zavřít") }
        }

        Spacer(Modifier.height(14.dp))

        // ── 0. Rank — nahoře, animovaný ──────────────────
        RankHero(currentRank = currentRank, totalPoints = totalPoints, loyalty = loyalty)

        Spacer(Modifier.height(14.dp))

        // ── 1. Jedna věta: co z toho plyne ───────────────
        Row(
            verticalAlignment = Alignment.CenterVertically,
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(16.dp))
                .background(if (canTake > 0) Sage else CardDefault)
                .padding(horizontal = 14.dp, vertical = 12.dp)
        ) {
            CannaIcon(
                id   = if (canTake > 0) R.drawable.ic_gift else R.drawable.ic_trend,
                tint = if (canTake > 0) OnBrand else Sage,
                size = 20.dp
            )
            Spacer(Modifier.width(12.dp))
            Column {
                Text(
                    text  = when {
                        canTake > 0 -> "Teď si můžeš vzít ${pluralRewards(canTake)}"
                        next != null -> "Do první odměny chybí ${formatPoints(next.pointsCost - currentPoints)} b"
                        else -> "Sbírej body za každý nákup"
                    },
                    style = MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.SemiBold),
                    color = if (canTake > 0) OnBrand else TextPrimary
                )
                Text(
                    text  = "Řekni si u pokladny a ukaž kartičku, body ti odečtou.",
                    style = MaterialTheme.typography.bodySmall,
                    color = if (canTake > 0) OnBrand.copy(alpha = 0.8f) else TextMuted
                )
            }
        }

        Spacer(Modifier.height(20.dp))

        // ── 2. Seznam odměn ───────────────────────────────
        SectionLabel("Za body si můžeš vzít")
        Spacer(Modifier.height(10.dp))
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .clip(RoundedCornerShape(20.dp))
                .background(Paper)
                .border(1.dp, BorderSoft, RoundedCornerShape(20.dp))
        ) {
            unlocked.forEachIndexed { i, item ->
                if (i > 0) HorizontalDivider(color = BorderSoft, modifier = Modifier.padding(start = 70.dp))
                RewardRow(item = item, points = currentPoints)
            }
            if (unlocked.isEmpty()) Text("Zatím tu nic není.", style = MaterialTheme.typography.bodySmall,
                color = TextMuted, modifier = Modifier.padding(16.dp))
        }

        // ── 3. Zamčené odměny vyšších ranků ───────────────
        if (locked.isNotEmpty()) {
            Spacer(Modifier.height(22.dp))
            SectionLabel("Odemkneš s vyšším rankem")
            Spacer(Modifier.height(10.dp))
            LockedRewards(locked)
        }

        // ── 4. Velká odměna ───────────────────────────────
        loyalty.finale?.let { f ->
            Spacer(Modifier.height(22.dp))
            FinaleCard(name = f.name, cost = f.cost, points = currentPoints)
        }

    }
}

private fun pluralRewards(n: Int) = when {
    n == 1 -> "1 odměnu"
    n in 2..4 -> "$n odměny"
    else -> "$n odměn"
}

@Composable
private fun RewardRow(item: ShopItem, points: Int) {
    val canAfford = points >= item.pointsCost
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .background(if (canAfford) Sage.copy(alpha = 0.07f) else Color.Transparent)
            .padding(horizontal = 14.dp, vertical = 12.dp),
        verticalAlignment = Alignment.CenterVertically
    ) {
        IconBubble(
            id         = item.icon,
            tint       = if (canAfford) OnBrand else Sage,
            background = if (canAfford) Sage else SageGlow,
            size       = 42.dp,
            iconSize   = 20.dp
        )
        Spacer(Modifier.width(14.dp))
        Column(modifier = Modifier.weight(1f)) {
            Text(item.name, style = MaterialTheme.typography.bodyLarge.copy(fontWeight = FontWeight.Medium), color = TextPrimary)
            Text("${formatPoints(item.pointsCost)} bodů", style = MaterialTheme.typography.bodySmall, color = TextMuted)
        }
        Spacer(Modifier.width(10.dp))
        if (canAfford) {
            Row(
                verticalAlignment = Alignment.CenterVertically,
                modifier = Modifier
                    .clip(RoundedCornerShape(12.dp))
                    .background(Sage)
                    .padding(start = 8.dp, end = 10.dp, top = 6.dp, bottom = 6.dp)
            ) {
                CannaIcon(id = R.drawable.ic_check, tint = OnBrand, size = 14.dp)
                Spacer(Modifier.width(4.dp))
                Text("Můžeš si vzít", style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold), color = OnBrand)
            }
        } else {
            Column(horizontalAlignment = Alignment.End, modifier = Modifier.width(104.dp)) {
                Text("chybí ${formatPoints(item.pointsCost - points)} b", style = MaterialTheme.typography.bodySmall, color = TextMuted)
                Spacer(Modifier.height(5.dp))
                ProgressBar(progress = points.toFloat() / item.pointsCost, color = Sage, height = 4)
            }
        }
    }
}

/** Odměny vyšších ranků: název ano, cena až po získání ranku. */
@Composable
private fun LockedRewards(locked: Map<MemberRank, List<ShopItem>>) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(20.dp))
            .background(CardDefault)
            .padding(horizontal = 16.dp, vertical = 6.dp)
    ) {
        locked.entries.forEachIndexed { i, (rank, items) ->
            if (i > 0) HorizontalDivider(color = BorderSoft)
            Row(verticalAlignment = Alignment.Top, modifier = Modifier.padding(vertical = 12.dp)) {
                RankBadge(rank = rank, size = 34.dp)
                Spacer(Modifier.width(12.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text  = "${rank.label} · od ${formatPoints(rank.requiredPoints)} b",
                        style = MaterialTheme.typography.bodyMedium.copy(fontWeight = FontWeight.SemiBold),
                        color = TextPrimary
                    )
                    Spacer(Modifier.height(4.dp))
                    items.forEach { item ->
                        Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.padding(vertical = 2.dp)) {
                            CannaIcon(id = R.drawable.ic_lock, tint = TextFaint, size = 13.dp)
                            Spacer(Modifier.width(8.dp))
                            Text(item.name, style = MaterialTheme.typography.bodyMedium, color = TextMuted)
                        }
                    }
                }
            }
        }
    }
}

/** Rank: aktuální rank + postup + cesta ranků vodorovně (5 odznaků v řadě). */
@Composable
private fun RankCard(currentRank: MemberRank, totalPoints: Int, loyalty: LoyaltyConfig) {
    val nextRank = currentRank.next
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(20.dp))
            .background(Paper)
            .border(1.dp, BorderSoft, RoundedCornerShape(20.dp))
            .padding(16.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            RankBadge(rank = currentRank, size = 46.dp)
            Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f)) {
                Text(currentRank.label, style = MaterialTheme.typography.headlineSmall, color = TextPrimary)
                Text(
                    text  = loyalty.bonusFor(currentRank).let { b -> if (b > 0) "+$b % bodů za každý nákup" else "Základní rank" },
                    style = MaterialTheme.typography.bodySmall,
                    color = TextMuted
                )
            }
        }
        Spacer(Modifier.height(12.dp))
        ProgressBar(progress = currentRank.progress(totalPoints), color = currentRank.color)
        Spacer(Modifier.height(6.dp))
        Text(
            text  = nextRank?.let {
                val nb = loyalty.bonusFor(it)
                "Na rank ${it.label}${if (nb > 0) " (+$nb %)" else ""} chybí ${formatPoints(it.requiredPoints - totalPoints)} b"
            } ?: "Nejvyšší rank, patříš do rodiny",
            style = MaterialTheme.typography.bodySmall,
            color = TextMuted
        )
        Text(
            text  = "Rank se počítá ze všech bodů, co jsi kdy nasbíral (${formatPoints(totalPoints)} b), a nikdy neklesá.",
            style = MaterialTheme.typography.bodySmall,
            color = TextFaint
        )

        Spacer(Modifier.height(16.dp))
        // Cesta ranků vodorovně
        Row(modifier = Modifier.fillMaxWidth(), verticalAlignment = Alignment.Top) {
            MemberRank.entries.forEachIndexed { i, rank ->
                val reached = totalPoints >= rank.requiredPoints
                val current = rank == currentRank
                Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.weight(1f)) {
                    Box(contentAlignment = Alignment.Center) {
                        if (current) Box(
                            Modifier
                                .size(42.dp)
                                .clip(RoundedCornerShape(50))
                                .border(2.dp, rank.color, RoundedCornerShape(50))
                        )
                        RankBadge(rank = rank, size = 34.dp, locked = !reached)
                    }
                    Spacer(Modifier.height(4.dp))
                    Text(
                        text  = rank.label,
                        style = MaterialTheme.typography.bodySmall.copy(
                            fontSize   = 11.sp,
                            fontWeight = if (current) FontWeight.SemiBold else FontWeight.Normal
                        ),
                        color = if (reached) TextPrimary else TextFaint,
                        maxLines = 1
                    )
                    Text(
                        text  = if (rank.requiredPoints == 0) "start" else formatPoints(rank.requiredPoints),
                        style = MaterialTheme.typography.bodySmall.copy(fontSize = 10.sp),
                        color = TextFaint,
                        maxLines = 1
                    )
                }
            }
        }
    }
}

@Composable
private fun ProgressBar(progress: Float, color: androidx.compose.ui.graphics.Color, height: Int = 6) {
    Box(
        modifier = Modifier
            .fillMaxWidth()
            .height(height.dp)
            .clip(RoundedCornerShape((height / 2).dp))
            .background(BorderSoft)
    ) {
        Box(
            modifier = Modifier
                .fillMaxWidth(progress.coerceIn(0f, 1f))
                .fillMaxHeight()
                .clip(RoundedCornerShape((height / 2).dp))
                .background(color)
        )
    }
}

/** Svislá čárkovaná spojnice mezi odznaky ranků. */
@Composable
private fun RankConnector(unlocked: Boolean) {
    val c = if (unlocked) Sage.copy(alpha = 0.6f) else BorderNormal
    Canvas(
        modifier = Modifier
            .width(46.dp)
            .height(26.dp)
    ) {
        drawLine(
            color       = c,
            start       = Offset(size.width / 2, 4f),
            end         = Offset(size.width / 2, size.height - 4f),
            strokeWidth = 2.5f * density / 1.5f,
            pathEffect  = if (unlocked) null else PathEffect.dashPathEffect(floatArrayOf(8f, 8f))
        )
    }
}

/** Hlavní odměna — tmavá karta se zlatým akcentem a postupem k ní. */
@Composable
private fun FinaleCard(name: String, cost: Int, points: Int) {
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(26.dp))
            .background(Brush.linearGradient(listOf(Color(0xFF2E4526), Forest, Color(0xFF1B2A16))))
            .drawBehind {
                val glow = Offset(size.width, 0f)
                drawCircle(
                    brush  = Brush.radialGradient(listOf(Honey.copy(alpha = 0.35f), Color.Transparent), center = glow, radius = size.width * 0.75f),
                    radius = size.width * 0.75f,
                    center = glow
                )
            }
            .padding(horizontal = 20.dp, vertical = 18.dp)
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            CannaIcon(id = R.drawable.ic_sparkle, tint = Honey, size = 15.dp)
            Spacer(modifier = Modifier.width(6.dp))
            Text("VELKÁ ODMĚNA", style = MaterialTheme.typography.labelSmall, color = Honey)
        }
        Spacer(modifier = Modifier.height(8.dp))
        Text(name, style = MaterialTheme.typography.headlineSmall, color = OnBrand)
        Row(verticalAlignment = Alignment.Bottom) {
            Text(
                text  = formatPoints(cost),
                style = MaterialTheme.typography.displayMedium.copy(fontSize = 30.sp, lineHeight = 34.sp),
                color = Honey
            )
            Spacer(modifier = Modifier.width(6.dp))
            Text("bodů", style = MaterialTheme.typography.bodyMedium, color = OnBrand.copy(alpha = 0.75f),
                modifier = Modifier.padding(bottom = 6.dp))
        }
        Spacer(modifier = Modifier.height(10.dp))
        Box(
            modifier = Modifier
                .fillMaxWidth()
                .height(6.dp)
                .clip(RoundedCornerShape(3.dp))
                .background(OnBrand.copy(alpha = 0.16f))
        ) {
            Box(
                modifier = Modifier
                    .fillMaxWidth((points.toFloat() / cost).coerceIn(0f, 1f))
                    .fillMaxHeight()
                    .clip(RoundedCornerShape(3.dp))
                    .background(Honey)
            )
        }
        Spacer(modifier = Modifier.height(8.dp))
        Text(
            text  = if (points >= cost) "Máš dost bodů, řekni si o ni na prodejně."
                    else "Máš ${formatPoints(points)} b · chybí ${formatPoints(cost - points)} b",
            style = MaterialTheme.typography.bodySmall,
            color = OnBrand.copy(alpha = 0.85f)
        )
    }
}


/**
 * Rank nahoře v odměnách: velký animovaný odznak (klepnutím se přehraje), název,
 * bonus, postup k dalšímu ranku a malá cesta všech ranků.
 */
@Composable
fun RankHero(currentRank: MemberRank, totalPoints: Int, loyalty: LoyaltyConfig) {
    var replay by remember { mutableStateOf(0) }
    val next = currentRank.next
    val tint = currentRank.color
    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        modifier = Modifier
            .fillMaxWidth()
            .clip(RoundedCornerShape(topStartPercent = 50, topEndPercent = 50, bottomStartPercent = 12, bottomEndPercent = 12))
            .background(Brush.verticalGradient(listOf(lerp(Forest, tint, 0.45f), Forest, Color(0xFF16220F))))
            .drawBehind {
                drawCircle(
                    Brush.radialGradient(listOf(tint.copy(alpha = 0.45f), Color.Transparent), Offset(size.width / 2, size.height * 0.28f), size.width * 0.5f),
                    size.width * 0.5f, Offset(size.width / 2, size.height * 0.28f)
                )
            }
            .padding(start = 18.dp, end = 18.dp, top = 22.dp, bottom = 18.dp)
    ) {
        Text("TVŮJ RANK", style = MaterialTheme.typography.labelSmall, color = OnBrand.copy(alpha = 0.7f))
        RankEmblem(
            rank = currentRank,
            size = 170.dp,
            replay = replay,
            modifier = Modifier.clickable(
                interactionSource = remember { androidx.compose.foundation.interaction.MutableInteractionSource() },
                indication = null
            ) { replay++ }
        )
        Text(currentRank.label, style = MaterialTheme.typography.displaySmall, color = OnBrand)
        val bonus = loyalty.bonusFor(currentRank)
        Text(
            text  = if (bonus > 0) "+$bonus % bodů za každý nákup" else "Za každý nákup sbíráš body",
            style = MaterialTheme.typography.bodyMedium,
            color = OnBrand.copy(alpha = 0.85f)
        )
        Spacer(Modifier.height(14.dp))
        Box(
            Modifier.fillMaxWidth().height(8.dp).clip(RoundedCornerShape(4.dp)).background(OnBrand.copy(alpha = 0.15f))
        ) {
            Box(
                Modifier.fillMaxWidth(currentRank.progress(totalPoints).coerceIn(0.02f, 1f)).fillMaxHeight()
                    .clip(RoundedCornerShape(4.dp))
                    .background(Brush.horizontalGradient(listOf(tint, lerp(tint, Color.White, 0.45f))))
            )
        }
        Spacer(Modifier.height(6.dp))
        Text(
            text  = next?.let { "Na rank ${it.label} chybí ${formatPoints(it.requiredPoints - totalPoints)} b" } ?: "Nejvyšší rank, patříš do rodiny",
            style = MaterialTheme.typography.bodySmall.copy(fontWeight = FontWeight.SemiBold),
            color = OnBrand
        )
        Text(
            text  = "Rank roste se všemi body, co kdy nasbíráš (${formatPoints(totalPoints)} b). Nikdy neklesá.",
            style = MaterialTheme.typography.bodySmall,
            color = OnBrand.copy(alpha = 0.6f),
            textAlign = androidx.compose.ui.text.style.TextAlign.Center
        )
        Spacer(Modifier.height(14.dp))
        Row(Modifier.fillMaxWidth()) {
            MemberRank.entries.forEach { r ->
                val reached = totalPoints >= r.requiredPoints
                Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.weight(1f).alpha(if (reached) 1f else 0.4f)) {
                    RankEmblem(rank = r, size = 44.dp, animate = false)
                    Text(r.label, style = MaterialTheme.typography.bodySmall.copy(fontSize = 10.sp,
                        fontWeight = if (r == currentRank) FontWeight.Bold else FontWeight.Normal), color = OnBrand, maxLines = 1)
                    Text(if (r.requiredPoints == 0) "start" else formatPoints(r.requiredPoints),
                        style = MaterialTheme.typography.bodySmall.copy(fontSize = 9.sp), color = OnBrand.copy(alpha = 0.6f), maxLines = 1)
                }
            }
        }
    }
}

/** 20000 → "20 000" */
fun formatPoints(n: Int): String = "%,d".format(java.util.Locale.ROOT, n).replace(',', '\u00A0')
