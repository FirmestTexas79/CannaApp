package cz.cannaclub.cannaapp.model

import com.google.firebase.firestore.Exclude
import com.google.firebase.firestore.IgnoreExtraProperties

/**
 * Produkt v nabídce Cannaclub.
 *
 * [imageUrl]  = URL v Firebase Storage (primární zdroj obrázku).
 * [imageName] = fallback na lokální drawable (použit při seedování bez uploadu).
 * [forms]     = dostupné formy: ["1g", "3g", "volně"].
 * [orderIndex]= pořadí v cikcak výstavce.
 */
@IgnoreExtraProperties
data class Product(
    val id: String = "",
    val name: String = "",
    val imageUrl: String = "",      // Firebase Storage URL (primární)
    val imageName: String = "",     // lokální drawable fallback
    val forms: List<String> = emptyList(),
    val description: String = "",
    val orderIndex: Int = 0,
    val category: String = "",
    /** Na Woltu vyprodané (nastavuje server, functions/menu.js). */
    val soldOut: Boolean = false,
    /** Na Woltu už vůbec není = obchod to neprodává (nastavuje server). */
    val gone: Boolean = false,
    /** Obsluha produkt ručně schovala v adminu. */
    val hidden: Boolean = false,
    /** Nejnižší cena z Woltu v Kč (0 = neznámá). */
    val price: Int = 0,
    /** Název na Woltu — podle něj server páruje produkt, i když ho obsluha přejmenuje. */
    val woltName: String = ""
) {
    /** Uvidí ho zákazník? Vyprodané, ukončené a schované ne. */
    @get:Exclude
    val isVisible: Boolean
        get() = !soldOut && !gone && !hidden

    /** Krátký důvod, proč ho zákazník nevidí (popisek v adminu). */
    @get:Exclude
    val hiddenReason: String?
        get() = when {
            hidden  -> "Schováno"
            gone    -> "Už není na Woltu"
            soldOut -> "Vyprodáno"
            else    -> null
        }

    /** Kategorie pro zobrazení; starší produkty bez kategorie patří ke konopí. */
    @get:Exclude
    val displayCategory: String
        get() = category.takeIf { it in CATEGORIES } ?: CATEGORIES.first()

    companion object {
        /** Pořadí kategorií v nabídce (stejné jako CATEGORIES ve webové appce). */
        val CATEGORIES = listOf("Konopí", "CBD", "Kosmetika", "Kuřácké potřeby", "Pro mazlíčky", "Pití", "Doplňky")
    }
}