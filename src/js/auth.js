const Auth = {
  isLoggedIn: false,
  currentUser: null,

  async init() {
    await SupabaseClient.init();
    
    if (SupabaseClient.isConfigured()) {
      const session = await SupabaseClient.getSession();
      if (session?.data?.session) {
        this.isLoggedIn = true;
        this.currentUser = session.data.session.user;
      }

      window.addEventListener('supabase:signedin', (e) => {
        this.isLoggedIn = true;
        this.currentUser = e.detail?.user || null;
        this.updateUI();
        window.dispatchEvent(new CustomEvent('auth:login'));
      });

      window.addEventListener('supabase:signedout', () => {
        this.isLoggedIn = false;
        this.currentUser = null;
        this.updateUI();
        window.dispatchEvent(new CustomEvent('auth:logout'));
      });
    }

    this.updateUI();
  },

  async checkSession() {
    if (!SupabaseClient.isConfigured()) return false;
    
    const { data } = await SupabaseClient.getCurrentUser();
    if (data?.user) {
      this.isLoggedIn = true;
      this.currentUser = data.user;
      return true;
    }
    return false;
  },

  updateUI() {
    const loginBtn = document.getElementById('loginBtn');
    const userMenu = document.getElementById('userMenu');
    const userEmail = document.getElementById('userEmail');
    const authStatus = document.getElementById('authStatus');

    if (this.isLoggedIn && this.currentUser) {
      if (loginBtn) loginBtn.classList.add('hidden');
      if (userMenu) userMenu.classList.remove('hidden');
      if (userEmail) userEmail.textContent = this.currentUser.email;
      if (authStatus) {
        authStatus.textContent = I18n.t('synced');
        authStatus.className = 'text-xs text-emerald-400';
      }
    } else {
      if (loginBtn) loginBtn.classList.remove('hidden');
      if (userMenu) userMenu.classList.add('hidden');
      if (authStatus) {
        authStatus.textContent = I18n.t('guestMode');
        authStatus.className = 'text-xs text-gray-400';
      }
    }
  },

  showLoginModal() {
    const modal = document.getElementById('authModal');
    const loginForm = document.getElementById('loginForm');
    const signupForm = document.getElementById('signupForm');
    
    if (modal) modal.classList.remove('hidden');
    if (loginForm) loginForm.classList.remove('hidden');
    if (signupForm) signupForm.classList.add('hidden');
    
    this.clearErrors();
  },

  hideLoginModal() {
    const modal = document.getElementById('authModal');
    if (modal) modal.classList.add('hidden');
    this.clearForms();
  },

  showSignupForm() {
    const loginForm = document.getElementById('loginForm');
    const signupForm = document.getElementById('signupForm');
    
    if (loginForm) loginForm.classList.add('hidden');
    if (signupForm) signupForm.classList.remove('hidden');
  },

  showLoginForm() {
    const loginForm = document.getElementById('loginForm');
    const signupForm = document.getElementById('signupForm');
    
    if (signupForm) signupForm.classList.add('hidden');
    if (loginForm) loginForm.classList.remove('hidden');
  },

  showError(message) {
    const errorEl = document.getElementById('authError');
    if (errorEl) {
      errorEl.textContent = message;
      errorEl.classList.remove('hidden');
    }
  },

  clearErrors() {
    const errorEl = document.getElementById('authError');
    if (errorEl) {
      errorEl.textContent = '';
      errorEl.classList.add('hidden');
    }
  },

  clearForms() {
    const emailInput = document.getElementById('loginEmail');
    const passwordInput = document.getElementById('loginPassword');
    const signupEmailInput = document.getElementById('signupEmail');
    const signupPasswordInput = document.getElementById('signupPassword');
    const signupConfirmInput = document.getElementById('signupConfirmPassword');

    if (emailInput) emailInput.value = '';
    if (passwordInput) passwordInput.value = '';
    if (signupEmailInput) signupEmailInput.value = '';
    if (signupPasswordInput) signupPasswordInput.value = '';
    if (signupConfirmInput) signupConfirmInput.value = '';

    this.clearErrors();
  },

  async handleLogin() {
    const email = document.getElementById('loginEmail')?.value;
    const password = document.getElementById('loginPassword')?.value;

    if (!email) {
      this.showError(I18n.t('emailRequired'));
      return;
    }
    if (!password) {
      this.showError(I18n.t('passwordRequired'));
      return;
    }

    try {
      await SupabaseClient.signIn(email, password);
      this.hideLoginModal();
      UI.playSound('success');
    } catch (error) {
      this.showError(I18n.t('loginError') + ': ' + (error.message || error));
    }
  },

  async handleSignup() {
    const email = document.getElementById('signupEmail')?.value;
    const password = document.getElementById('signupPassword')?.value;
    const confirm = document.getElementById('signupConfirmPassword')?.value;

    if (!email) {
      this.showError(I18n.t('emailRequired'));
      return;
    }
    if (!password) {
      this.showError(I18n.t('passwordRequired'));
      return;
    }
    if (password !== confirm) {
      this.showError(I18n.t('passwordsDontMatch'));
      return;
    }

    try {
      await SupabaseClient.signUp(email, password);
      this.hideLoginModal();
      UI.playSound('success');
    } catch (error) {
      this.showError(I18n.t('signupError') + ': ' + (error.message || error));
    }
  },

  async handleGoogleLogin() {
    try {
      await SupabaseClient.signInWithGoogle();
    } catch (error) {
      this.showError(error.message || error);
    }
  },

  async handleLogout() {
    try {
      await SupabaseClient.signOut();
      UI.playSound('nav');
    } catch (error) {
      console.error('Logout error:', error);
    }
  },

  getUserEmail() {
    return this.currentUser?.email || null;
  },

  getUserId() {
    return this.currentUser?.id || null;
  }
};
