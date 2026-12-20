package cz.cannaclub.cannaapp.navigation

import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.lifecycle.viewmodel.compose.viewModel
import androidx.navigation.NavHostController
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import cz.cannaclub.cannaapp.ui.admin.AdminListScreen
import cz.cannaclub.cannaapp.ui.admin.AdminLoginScreen
import cz.cannaclub.cannaapp.ui.admin.AdminLoyaltyScreen
import cz.cannaclub.cannaapp.viewmodel.LoyaltyAdminViewModel
import cz.cannaclub.cannaapp.ui.components.ProductShowcaseScreen
import cz.cannaclub.cannaapp.ui.user.DashboardScreen
import cz.cannaclub.cannaapp.ui.user.LoginScreen
import cz.cannaclub.cannaapp.ui.user.RegisterScreen
import cz.cannaclub.cannaapp.ui.user.SplashScreen
import cz.cannaclub.cannaapp.viewmodel.AdminViewModel
import cz.cannaclub.cannaapp.viewmodel.Startup
import cz.cannaclub.cannaapp.viewmodel.ProductViewModel
import cz.cannaclub.cannaapp.viewmodel.UserViewModel

object Routes {

    const val SPLASH            = "splash"
    const val USER_LOGIN        = "user_login"
    const val REGISTER          = "register"
    const val DASHBOARD         = "dashboard"
    const val ADMIN_LOGIN       = "admin_login"
    const val ADMIN_LIST        = "admin_list"
    const val PRODUCT_SHOWCASE  = "product_showcase"
    const val ADMIN_PRODUCTS    = "admin_products"
    const val ADMIN_LOYALTY     = "admin_loyalty"
    const val ADMIN_REWARDS     = "admin_rewards"
}

@Composable
fun CannaNavGraph(
    navController: NavHostController = rememberNavController()
) {
    val userViewModel: UserViewModel     = viewModel()
    val adminViewModel: AdminViewModel   = viewModel()
    val productViewModel: ProductViewModel = viewModel()

    NavHost(
        navController    = navController,
        startDestination = Routes.SPLASH
    ) {

        // ── Splash ────────────────────────────────────────────
        // Logo zůstane, dokud není jasné, kam pustit (automatické přihlášení běží souběžně)
        composable(Routes.SPLASH) {
            LaunchedEffect(Unit) { userViewModel.startup() }
            val startup by userViewModel.startup.collectAsState()

            SplashScreen(
                ready      = startup != Startup.CHECKING,
                onFinished = {
                    val target = when (userViewModel.startup.value) {
                        Startup.CUSTOMER -> Routes.DASHBOARD
                        Startup.ADMIN    -> Routes.ADMIN_LIST
                        else             -> Routes.USER_LOGIN
                    }
                    navController.navigate(target) {
                        popUpTo(Routes.SPLASH) { inclusive = true }
                    }
                }
            )
        }

        // ── User Login ────────────────────────────────────────
        composable(Routes.USER_LOGIN) {
            LoginScreen(
                viewModel      = userViewModel,
                onLoginSuccess = {
                    navController.navigate(Routes.DASHBOARD) {
                        popUpTo(Routes.USER_LOGIN) { inclusive = true }
                    }
                },
                onAdminClick = {
                    navController.navigate(Routes.ADMIN_LOGIN)
                },
                onRegisterClick = {
                    navController.navigate(Routes.REGISTER)
                }
            )
        }

        // ── Registrace ────────────────────────────────────────
        composable(Routes.REGISTER) {
            RegisterScreen(
                viewModel    = userViewModel,
                onRegistered = {
                    navController.navigate(Routes.DASHBOARD) {
                        popUpTo(Routes.USER_LOGIN) { inclusive = true }
                    }
                },
                onBack = { navController.popBackStack() }
            )
        }

        // ── Dashboard ─────────────────────────────────────────
        composable(Routes.DASHBOARD) {
            // Přivázání zařízení k účtu se nepodařilo obnovit → zpět na přihlášení (údaje zůstanou vyplněné)
            val lost by userViewModel.sessionLost.collectAsState()
            LaunchedEffect(lost) {
                if (lost) {
                    userViewModel.sessionLostHandled()
                    navController.navigate(Routes.USER_LOGIN) { popUpTo(Routes.DASHBOARD) { inclusive = true } }
                }
            }
            DashboardScreen(
                viewModel       = userViewModel,
                onLogout        = {
                    userViewModel.logout()
                    navController.navigate(Routes.USER_LOGIN) {
                        popUpTo(Routes.DASHBOARD) { inclusive = true }
                    }
                },
                onProductsClick = {
                    navController.navigate(Routes.PRODUCT_SHOWCASE)
                }
            )
        }

        // ── Zákaznická výstavka produktů ──────────────────────
        composable(Routes.PRODUCT_SHOWCASE) {
            ProductShowcaseScreen(
                viewModel = productViewModel,
                isAdmin   = false,
                onBack    = { navController.popBackStack() }
            )
        }

        // ── Admin Login ───────────────────────────────────────
        composable(Routes.ADMIN_LOGIN) {
            AdminLoginScreen(
                viewModel      = adminViewModel,
                onLoginSuccess = {
                    navController.navigate(Routes.ADMIN_LIST) {
                        popUpTo(Routes.ADMIN_LOGIN) { inclusive = true }
                    }
                },
                onBackClick = {
                    navController.popBackStack()
                }
            )
        }

        // ── Admin List ────────────────────────────────────────
        composable(Routes.ADMIN_LIST) {
            AdminListScreen(
                viewModel       = adminViewModel,
                onLogout        = {
                    adminViewModel.logout()
                    navController.navigate(Routes.USER_LOGIN) {
                        popUpTo(Routes.ADMIN_LIST) { inclusive = true }
                    }
                },
                onProductsClick = {
                    navController.navigate(Routes.ADMIN_PRODUCTS)
                },
                onLoyaltyClick  = {
                    navController.navigate(Routes.ADMIN_LOYALTY)
                },
                onRewardsClick  = {
                    navController.navigate(Routes.ADMIN_REWARDS)
                }
            )
        }

        // ── Admin: akce, bonusy za rank, zprávy ──────────────
        composable(Routes.ADMIN_LOYALTY) {
            val loyaltyViewModel: LoyaltyAdminViewModel = viewModel()
            AdminLoyaltyScreen(
                viewModel = loyaltyViewModel,
                onBack    = { navController.popBackStack() }
            )
        }

        // ── Admin: odměny za body ────────────────────────────
        composable(Routes.ADMIN_REWARDS) {
            val loyaltyViewModel: LoyaltyAdminViewModel = viewModel()
            cz.cannaclub.cannaapp.ui.admin.AdminRewardsScreen(
                viewModel = loyaltyViewModel,
                onBack    = { navController.popBackStack() }
            )
        }

        // ── Admin výstavka produktů (s CRUD) ─────────────────
        composable(Routes.ADMIN_PRODUCTS) {
            ProductShowcaseScreen(
                viewModel = productViewModel,
                isAdmin   = true,
                onBack    = { navController.popBackStack() }
            )
        }
    }
}
