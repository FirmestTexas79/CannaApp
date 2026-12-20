package cz.cannaclub.cannaapp.ui.admin

import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.runtime.mutableStateMapOf
import kotlinx.coroutines.delay

import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CheckboxDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Snackbar
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import cz.cannaclub.cannaapp.R
import cz.cannaclub.cannaapp.ui.components.CannaIcon
import cz.cannaclub.cannaapp.ui.components.DecorativePlants
import cz.cannaclub.cannaapp.ui.components.SectionLabel
import cz.cannaclub.cannaapp.ui.components.SystemBarsAppearance
import cz.cannaclub.cannaapp.ui.theme.AdminBackground
import cz.cannaclub.cannaapp.ui.theme.BorderNormal
import cz.cannaclub.cannaapp.ui.theme.CardDefault
import cz.cannaclub.cannaapp.ui.theme.Gold
import cz.cannaclub.cannaapp.ui.theme.GoldDim
import cz.cannaclub.cannaapp.ui.theme.Honey
import cz.cannaclub.cannaapp.ui.theme.LeafDecorAdmin
import cz.cannaclub.cannaapp.ui.theme.Paper
import cz.cannaclub.cannaapp.ui.theme.PillBackground
import cz.cannaclub.cannaapp.ui.theme.PointsRed
import cz.cannaclub.cannaapp.ui.theme.TextFaint
import cz.cannaclub.cannaapp.ui.theme.TextMuted
import cz.cannaclub.cannaapp.ui.theme.TextPrimary
import cz.cannaclub.cannaapp.viewmodel.LoyaltyAdminViewModel
import cz.cannaclub.cannaapp.viewmodel.LoyaltyAdminViewModel.Duration
import androidx.compose.runtime.mutableStateListOf
import cz.cannaclub.cannaapp.model.MemberRank
import cz.cannaclub.cannaapp.model.Reward

/**
 * Admin: odměny za body — stejné jako ve webovém adminu (config/rewards).
 * Každá odměna jako karta: název, kolik bodů, od jakého ranku, obrázek.
 * Pod tím velká odměna a body potřebné na ranky. Uložit = zákazníci to vidí hned.
 */
private class EditReward(name: String, cost: String, rank: String, icon: String) {
    var name by mutableStateOf(name); var cost by mutableStateOf(cost)
    var rank by mutableStateOf(rank); var icon by mutableStateOf(icon)
}

private val DEFAULT_REWARDS = listOf(
    Reward("Papírky dle výběru", 100, "gift", "ZAKAZNIK"), Reward("Zapalovač", 150, "gift", "ZAKAZNIK"),
    Reward("Drtička Bulldog", 300, "cube", "BRONZOVY"), Reward("CBD čaj", 400, "leaf", "BRONZOVY"),
    Reward("CBD med", 550, "leaf", "STRIBRNY"), Reward("1 g kytek dle výběru", 650, "bud", "STRIBRNY"),
    Reward("CBD olej 10 %", 1400, "leaf", "ZLATY"), Reward("3 g kytek dle výběru", 1800, "bud", "ZLATY"),
    Reward("Klobouk Bulldog", 2200, "bag", "RODINA"), Reward("CBD olej 20 %", 3500, "leaf", "RODINA"),
)
private val ICONS = listOf("gift" to "Dárek", "preroll" to "Jointík", "bud" to "Kytka", "cube" to "Hash", "leaf" to "Lístek", "bag" to "Taška")

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun AdminRewardsScreen(viewModel: LoyaltyAdminViewModel, onBack: () -> Unit) {
    LaunchedEffect(Unit) { viewModel.start() }
    val config  by viewModel.config.collectAsState()
    val busy    by viewModel.busy.collectAsState()
    val message by viewModel.message.collectAsState()
    val snackbar = remember { SnackbarHostState() }
    LaunchedEffect(message) { message?.let { snackbar.showSnackbar(it); viewModel.messageShown() } }

    val items = remember { mutableStateListOf<EditReward>() }
    var loaded by remember { mutableStateOf(false) }
    var finaleOn by remember { mutableStateOf(true) }
    var finaleName by remember { mutableStateOf("") }
    var finaleCost by remember { mutableStateOf("") }
    val rankFrom = remember { mutableStateMapOf<String, String>() }

    // Naplnit z databáze jednou (po načtení configu)
    LaunchedEffect(config) {
        if (loaded) return@LaunchedEffect
        delay(400)
        items.clear()
        (config.rewards.ifEmpty { DEFAULT_REWARDS }).forEach { items.add(EditReward(it.name, it.cost.toString(), it.rank, it.icon)) }
        finaleOn = config.finale != null
        finaleName = config.finale?.name.orEmpty(); finaleCost = config.finale?.cost?.toString().orEmpty()
        MemberRank.entries.drop(1).forEach { rankFrom[it.name] = it.requiredPoints.toString() }
        loaded = true
    }
    var error by remember { mutableStateOf<String?>(null) }
    fun save() {
        val parsed = items.map { Reward(it.name.trim(), it.cost.toIntOrNull() ?: 0, it.icon, it.rank) }
        val steps = MemberRank.entries.drop(1).map { rankFrom[it.name]?.toIntOrNull() ?: 0 }
        error = when {
            parsed.any { it.name.isBlank() || it.cost <= 0 } -> "Každá odměna potřebuje název a počet bodů."
            finaleOn && (finaleName.isBlank() || (finaleCost.toIntOrNull() ?: 0) <= 0) -> "Velká odměna potřebuje název a počet bodů."
            steps.withIndex().any { (i, v) -> v <= 0 || (i > 0 && v <= steps[i - 1]) } -> "Body na ranky musí od Bronzového po Rodinu stoupat."
            else -> null
        }
        if (error != null) return
        viewModel.saveRewards(
            parsed,
            if (finaleOn) Reward(finaleName.trim(), finaleCost.toInt(), "sparkle") else null,
            MemberRank.entries.drop(1).associate { it.name to (rankFrom[it.name]!!.toInt()) }
        )
    }

    SystemBarsAppearance(lightBackground = false)
    Box(Modifier.fillMaxSize().background(AdminBackground)) {
        DecorativePlants(modifier = Modifier.fillMaxSize(), color = LeafDecorAdmin)
        Box(
            Modifier.fillMaxSize().statusBarsPadding().navigationBarsPadding()
                .padding(horizontal = 12.dp, vertical = 10.dp).clip(RoundedCornerShape(32.dp)).background(PillBackground)
        ) {
            LazyColumn(
                modifier = Modifier.fillMaxSize(),
                contentPadding = PaddingValues(start = 18.dp, end = 18.dp, top = 18.dp, bottom = 120.dp)
            ) {
                item {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Box(Modifier.size(42.dp).clip(CircleShape).background(CardDefault).clickable { onBack() }, contentAlignment = Alignment.Center) {
                            CannaIcon(id = R.drawable.ic_chevron_left, tint = TextPrimary, size = 20.dp)
                        }
                        Spacer(Modifier.width(12.dp))
                        Column {
                            SectionLabel("Obsluha", color = Gold)
                            Text("Odměny", style = MaterialTheme.typography.headlineLarge, color = TextPrimary)
                        }
                    }
                    Spacer(Modifier.height(8.dp))
                    Text("Uprav název nebo body a dej Uložit. Zákazníci změnu uvidí hned. Odměny vyšších ranků vidí zamčené.",
                        style = MaterialTheme.typography.bodyMedium, color = TextMuted)
                    Spacer(Modifier.height(14.dp))
                }
                itemsIndexed(items) { i, r ->
                    AdminCard {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Box(Modifier.size(42.dp).clip(CircleShape).background(GoldDim), contentAlignment = Alignment.Center) {
                                CannaIcon(id = cz.cannaclub.cannaapp.ui.user.rewardIcon(r.icon), tint = Gold, size = 20.dp)
                            }
                            Spacer(Modifier.width(10.dp))
                            Box(Modifier.weight(1f)) { AdminTextField(value = r.name, onValueChange = { r.name = it.take(40) }, placeholder = "Název odměny") }
                            Spacer(Modifier.width(6.dp))
                            Box(Modifier.size(40.dp).clip(CircleShape).clickable { items.removeAt(i) }, contentAlignment = Alignment.Center) {
                                CannaIcon(id = R.drawable.ic_close, tint = PointsRed, size = 18.dp, contentDescription = "Odebrat")
                            }
                        }
                        Spacer(Modifier.height(10.dp))
                        FieldLabel("Bodů")
                        AdminTextField(value = r.cost, onValueChange = { r.cost = it.filter(Char::isDigit).take(6) }, placeholder = "100")
                        Spacer(Modifier.height(10.dp))
                        FieldLabel("Od ranku")
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            MemberRank.entries.forEach { rk -> Chip(rk.label, r.rank == rk.name) { r.rank = rk.name } }
                        }
                        Spacer(Modifier.height(10.dp))
                        FieldLabel("Obrázek")
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            ICONS.forEach { (k, l) -> Chip(l, r.icon == k) { r.icon = k } }
                        }
                    }
                    Spacer(Modifier.height(10.dp))
                }
                item {
                    SecondaryButton("+ Přidat odměnu", Gold, true) { items.add(EditReward("", "", "ZAKAZNIK", "gift")) }
                    Spacer(Modifier.height(22.dp))
                    SectionLabel("Velká odměna (cíl)")
                    Spacer(Modifier.height(10.dp))
                    AdminCard {
                        CheckRow("Ukazovat zákazníkům velkou odměnu", finaleOn) { finaleOn = it }
                        if (finaleOn) {
                            Spacer(Modifier.height(10.dp))
                            FieldLabel("Název")
                            AdminTextField(value = finaleName, onValueChange = { finaleName = it.take(40) }, placeholder = "Menší bong dle výběru")
                            Spacer(Modifier.height(10.dp))
                            FieldLabel("Bodů")
                            AdminTextField(value = finaleCost, onValueChange = { finaleCost = it.filter(Char::isDigit).take(6) }, placeholder = "20000")
                        }
                    }
                    Spacer(Modifier.height(22.dp))
                    SectionLabel("Body potřebné na rank")
                    Spacer(Modifier.height(4.dp))
                    Text("Počítají se všechny nasbírané body za celou dobu.", style = MaterialTheme.typography.bodySmall, color = TextMuted)
                    Spacer(Modifier.height(10.dp))
                    AdminCard {
                        MemberRank.entries.drop(1).forEach { rk ->
                            Row(verticalAlignment = Alignment.CenterVertically, modifier = Modifier.padding(vertical = 4.dp)) {
                                cz.cannaclub.cannaapp.ui.components.RankBadge(rank = rk, size = 30.dp)
                                Spacer(Modifier.width(10.dp))
                                Text(rk.label, style = MaterialTheme.typography.bodyLarge, color = TextPrimary, modifier = Modifier.weight(1f))
                                Box(Modifier.width(120.dp)) {
                                    AdminTextField(value = rankFrom[rk.name].orEmpty(), onValueChange = { rankFrom[rk.name] = it.filter(Char::isDigit).take(6) }, placeholder = "b")
                                }
                            }
                        }
                    }
                }
            }
            // Uložit — pořád vidět dole
            Column(Modifier.align(Alignment.BottomCenter).fillMaxWidth().padding(16.dp)) {
                error?.let { Text(it, style = MaterialTheme.typography.bodySmall, color = PointsRed, modifier = Modifier.padding(bottom = 6.dp)) }
                PrimaryAdminButton(if (busy) "Ukládám…" else "Uložit odměny", enabled = loaded && !busy) { save() }
            }
        }
        SnackbarHost(snackbar, Modifier.align(Alignment.BottomCenter).navigationBarsPadding().padding(bottom = 90.dp)) { data ->
            Snackbar(snackbarData = data, containerColor = TextPrimary, contentColor = PillBackground, shape = RoundedCornerShape(12.dp), modifier = Modifier.padding(horizontal = 20.dp))
        }
    }
}
