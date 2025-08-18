// ----------------------------------------------------------------------

const ROOTS = {
  AUTH: '/auth',
  DASHBOARD: '/dashboard',
};

// ----------------------------------------------------------------------

export const paths = {
  minimalUI: 'https://mui.com/store/items/minimal-dashboard/',
  // AUTH
  auth: {
    jwt: {
      login: `${ROOTS.AUTH}/jwt/login`,
      register: `${ROOTS.AUTH}/jwt/register`,
    },
    confirmRegister: `${ROOTS.AUTH}/confirm-register`,
    selectProfile: `${ROOTS.AUTH}/select-profile`,
  },
  // DASHBOARD
  dashboard: {
    root: ROOTS.DASHBOARD,
    general: {
      overview: `${ROOTS.DASHBOARD}/overview`,
      analytics: `${ROOTS.DASHBOARD}/analytics`,
      banking: `${ROOTS.DASHBOARD}/banking`,
      booking: `${ROOTS.DASHBOARD}/booking`,
      file: `${ROOTS.DASHBOARD}/file`,
    },
    user: {
      root: `${ROOTS.DASHBOARD}/user`,
      list: `${ROOTS.DASHBOARD}/user/list`,
      new: `${ROOTS.DASHBOARD}/user/new`,
      edit: (id) => `${ROOTS.DASHBOARD}/user/${id}/edit`,
      profile: `${ROOTS.DASHBOARD}/user/profile`,
    },
    company: {
      root: `${ROOTS.DASHBOARD}/company`,
      list: `${ROOTS.DASHBOARD}/company/list`,
      new: `${ROOTS.DASHBOARD}/company/new`,
      edit: (id) => `${ROOTS.DASHBOARD}/company/${id}/edit`,
    },
    prospect: {
      root: `${ROOTS.DASHBOARD}/prospect`,
      list: `${ROOTS.DASHBOARD}/prospect/list`,
    },
    profile: `${ROOTS.DASHBOARD}/profile`,
    setting: `${ROOTS.DASHBOARD}/setting`,
  },
};