import { expect, test } from '@playwright/test';

test.describe('E2E — React Native App (Expo Web: Auth & Navigation)', () => {
  test('redirige a /login al intentar abrir una pantalla protegida sin sesión', async ({ page }) => {
    await page.goto('/activities');

    await expect(page).toHaveURL(/\/login(\?|$)/);
    await expect(page.getByText('Iniciar sesión', { exact: true })).toBeVisible();
  });

  test('muestra error al iniciar sesión con credenciales incorrectas', async ({ page }) => {
    await page.goto('/login');

    await page.getByLabel('Correo electrónico', { exact: true }).fill('no-existe-rn@example.com');
    await page.getByLabel('Contraseña', { exact: true }).fill('PasswordIncorrecta123');
    await page.getByRole('button', { name: 'Entrar' }).click();

    await expect(page.getByRole('alert')).toBeVisible();
    await expect(page).toHaveURL(/\/login(\?|$)/);
  });

  test('flujo completo: registro -> login -> navegar por tabs -> recargar (persistencia) -> logout', async ({
    page,
  }) => {
    const uniqueId = Date.now();
    const userName = `RN User ${uniqueId}`;
    const userEmail = `e2e.rn.${uniqueId}@example.com`;
    const userPassword = 'Password123!';

    // 1. Registro de usuario nuevo
    await page.goto('/register');
    await page.getByLabel('Nombre', { exact: true }).fill(userName);
    await page.getByLabel('Correo electrónico', { exact: true }).fill(userEmail);
    await page.getByLabel('Contraseña', { exact: true }).fill(userPassword);
    await page.getByLabel('Repetir contraseña', { exact: true }).fill(userPassword);
    await page.getByRole('checkbox').click();
    await page.getByRole('button', { name: 'Registrarme' }).click();

    // Redirección al login tras registrarse
    await expect(page).toHaveURL(/\/login(\?|$)/);

    // 2. Login con el usuario recién creado
    await page.getByLabel('Correo electrónico', { exact: true }).fill(userEmail);
    await page.getByLabel('Contraseña', { exact: true }).fill(userPassword);
    await page.getByRole('button', { name: 'Entrar' }).click();

    // 3. Verifica acceso a las tabs protegidas
    await expect(page.getByRole('button', { name: 'Cerrar sesión' })).toBeVisible({ timeout: 15_000 });

    // 4. Navega a la pestaña Actividades
    await page.locator('a[role="tab"][href="/activities"]').click();
    await expect(page).toHaveURL(/\/activities$/);

    // 5. Recarga y comprueba persistencia de sesión
    await page.reload();
    await expect(page.getByRole('button', { name: 'Cerrar sesión' })).toBeVisible({ timeout: 15_000 });

    // 6. Cierra sesión y verifica redirección a /login
    await page.getByRole('button', { name: 'Cerrar sesión' }).click();
    await expect(page).toHaveURL(/\/login(\?|$)/);
  });
});
