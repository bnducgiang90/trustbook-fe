// A real store with the voucher module only, for screens that read the kind catalog, counts or settings.
import Vue from 'vue'
import Vuex from 'vuex'
import vouchers from '@/store/modules/vouchers'

Vue.use(Vuex)
export const voucherStore = () => new Vuex.Store({ modules: { vouchers }})
