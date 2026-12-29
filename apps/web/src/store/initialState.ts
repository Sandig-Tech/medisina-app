import type { MedisinaState } from './types';

/**
 * The app starts empty. Every list fills from the backend on sign-in (see
 * `docs/workflows/add-a-feature.md`). There are no synthetic runtime records.
 * There is no localStorage persistence — the API is the single store.
 */
export const INITIAL_STATE: MedisinaState = {
  loading: false,
  stockSearchLoading: false,
  error: null,
  seniorDiscount: true,
  searchQuery: '',
  stockItems: [],
  pings: [],
  resetaOrders: [],
  driverQueue: [],
  reminders: [],
  customerProfile: {
    name: '',
    caregiverName: '',
    phone: '',
    address: '',
  },
  threads: {},
  loadingThreads: [],
  activeOrderId: '',
};
