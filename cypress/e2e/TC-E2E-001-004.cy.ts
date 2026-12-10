/* TC-E2E-001: Login menggunakan akun valid
 * TC-E2E-002: Menggunakan fitur pencarian tugas
 * TC-E2E-003: Validasi nama tugas kosong
 * TC-E2E-004: Menambahkan tugas baru
 */

// ==========================================
// 1. HELPER LOGIN
// ==========================================

/// <reference types="cypress" />

const login = () => {
  cy.env(['USER_EMAIL', 'USER_PASSWORD']).then((env) => {
    const email = env.USER_EMAIL as string;
    const password = env.USER_PASSWORD as string;

    // Memastikan kredensial tersedia.
    expect(typeof email === 'string' && email.length > 0, 'Email pengguna').to.equal(true);
    expect(typeof password === 'string' && password.length > 0, 'Password pengguna').to.equal(true);

    // Membuka halaman login.
    cy.visit('/');

    // Mengisi email.
    cy.get('input[type="email"]')
      .should('be.visible')
      .clear()
      .type(email);

    // Mengisi password.
    cy.get('input[type="password"]')
      .should('be.visible')
      .clear()
      .type(password, { log: false });

    // Klik tombol login.
    cy.get('button[type="submit"]')
      .should('be.visible')
      .click();

    // Memastikan dashboard berhasil dibuka.
    cy.contains('Ringkasan Status Tugas', {
      timeout: 15000
    }).should('be.visible');
  });
};

const openTaskPage = () => {
  login();

  // Use the full navigation label so this does not match the add-task button.
  cy.contains('button', 'Daftar Tugas')
    .should('be.visible')
    .click();

  cy.contains('Kelola Daftar Tugas').should('be.visible');
  cy.get(
    'input[placeholder="Cari nama tugas atau mata kuliah..."]'
  ).should('be.visible');
};


// ==========================================
// 2. TEST SUITE
// ==========================================

describe('TC-E2E-001-004 | Pengujian End-to-End Manajemen Tugas', () => {
  // ========================================
  // TC-E2E-001: LOGIN
  // ========================================
  it('TC-E2E-001 | Pengguna berhasil login menggunakan akun valid', () => {
    login();
    cy.contains('Ringkasan Status Tugas').should('be.visible');
  });

  // ========================================
  // TC-E2E-002: PENCARIAN TUGAS
  // ========================================
  it('TC-E2E-002 | Pengguna dapat mencari tugas', () => {
    openTaskPage();

    cy.get('input[placeholder="Cari nama tugas atau mata kuliah..."]')
      .type('TidakAdaTugasSQA');

    cy.contains('Tugas Tidak Ditemukan').should('be.visible');
  });

  // ========================================
  // TC-E2E-003: VALIDASI FORM TUGAS
  // ========================================
  it('TC-E2E-003 | Nama tugas wajib diisi', () => {
    openTaskPage();

    cy.contains('button', 'Tambah Tugas Baru')
      .first()
      .should('be.visible')
      .click();

    cy.get('input[placeholder="Nama Tugas"]').should('be.visible');
    cy.contains('button', 'Simpan Tugas Baru').click();
    cy.contains('Nama tugas wajib diisi.').should('be.visible');
  });

  // ========================================
  // TC-E2E-004: TAMBAH TUGAS
  // ========================================
  it('TC-E2E-004 | Pengguna berhasil menambahkan tugas baru', () => {
    openTaskPage();

    cy.get('input[placeholder="Cari nama tugas atau mata kuliah..."]')
      .type('TidakAdaTugasSQA');
    cy.contains('h4', 'Tugas Tidak Ditemukan').should('be.visible');

    // Generate a unique suffix using letters only to satisfy form validation.
    const timestamp = Date.now();
    const uniqueSuffix = Array.from({ length: 8 }, (_, index) =>
      String.fromCharCode(97 + Math.floor(timestamp / 26 ** index) % 26)
    ).join('');
    const taskName = `Pengujian SQA Otomatis ${uniqueSuffix}`;

    cy.contains('h4', 'Tugas Tidak Ditemukan')
      .parent()
      .find('button')
      .click();

    cy.get('input[placeholder="Nama Tugas"]')
      .should('be.visible')
      .type(taskName);

    cy.get('form select').first().then(($select) => {
      const element = $select[0] as HTMLSelectElement;
      const option = Array.from(element.options).find(
        (item) => item.value.trim() !== '' && !item.disabled
      );

      expect(Boolean(option), 'Pilihan mata kuliah tersedia').to.equal(true);
      cy.wrap($select).select(option!.value);
    });

    cy.get('input[type="date"]')
      .should('be.visible')
      .and('not.have.value', '');

    cy.contains('button', 'Simpan Tugas Baru')
      .should('be.visible')
      .click();

    cy.get('input[placeholder="Cari nama tugas atau mata kuliah..."]').clear();
    cy.contains(taskName, { timeout: 15000 }).should('be.visible');
  });
});