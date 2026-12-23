import { login, logout, getInfo } from '@/api/user'
import { getToken, removeToken, setUser, getUser } from '@/utils/auth'
import { setUnit } from '@/utils/work-unit'
import router, { resetRouter } from '@/router'

const state = {
  token: getToken(),
  user: getUser(),
  name: '',
  avatar: '',
  introduction: '',
  roles: []
}

const mutations = {
  SET_USER: (state, user) => {
    state.user = user
  },
  SET_REFRESH_TOKEN: (state, token) => {
    state.refreshToken = token
  },
  SET_TOKEN: (state, token) => {
    state.token = token
  },
  SET_INTRODUCTION: (state, introduction) => {
    state.introduction = introduction
  },
  SET_NAME: (state, name) => {
    state.name = name
  },
  SET_AVATAR: (state, avatar) => {
    state.avatar = avatar
  },
  SET_ROLES: (state, roles) => {
    state.roles = roles
  }
}

const actions = {
  // user login
  login({ commit }, userInfo) {
    const { username, password, mst, financialYear, expectedOwner, quiet } = userInfo
    return new Promise((resolve, reject) => {
      // Spec P9: unit and year are optional; without them the server opens the home unit and its latest year.
      const credentials = { username: username.trim(), password, mst: (mst && mst.trim()) || undefined, financialYear: financialYear || undefined }
      if (expectedOwner) credentials.expectedOwner = expectedOwner
      // quiet: the caller shows its own message, so skip the global error toast.
      const authentication = expectedOwner || quiet ? login(credentials, true) : login(credentials)
      authentication.then(response => {
        if (expectedOwner && String(response.user.uId) !== expectedOwner) throw new Error('Tài khoản khác người lập nháp')
        // console.log('login response: ', response)
        // const { data } = response
        commit('SET_TOKEN', 'session')
        const year = financialYear || response.user.financialYear
        const userInfo = {
          user: { user: response.user, financialYear: year },
          roles: ['accountant'],
          introduction: '',
          avatar: '',
          name: response.user.email || username
        }
        commit('SET_USER', userInfo)
        setUser(userInfo)
        // The login form named a unit. If it is a granted unit rather than the home unit, work in it right away.
        // Only a year picked on the form is kept: a unit without years still gets the current year in the response,
        // and sending that one would be refused (FEAT-FISCAL-YEAR-01).
        if (credentials.mst && response.user.unit) setUnit(response.user.unit === response.user.taxCode ? '' : response.user.unit, financialYear)
        resolve()
      }).catch(error => {
        reject(error)
      })
    })
  },

  // get user info
  getInfo({ commit, state }) {
    return new Promise((resolve, reject) => {
      const userInfo = state.user
      // const userInfo = {
      //   roles: ['admin'],
      //   introduction: 'I am a super administrator',
      //   avatar: 'https://wpimg.wallstcn.com/f778738c-e4f8-4870-b634-56703b4acafe.gif',
      //   name: 'Super Admin'
      // }

      if (!userInfo.roles || userInfo.roles.length === 0) {
        reject('getInfo: roles must be a non-null array!')
      }

      commit('SET_ROLES', userInfo.roles)
      commit('SET_NAME', userInfo.name)
      commit('SET_AVATAR', userInfo.avatar)
      commit('SET_INTRODUCTION', userInfo.introduction)

      resolve(userInfo) // ✅ BẮT BUỘC
    })
  },

  // getInfo({ commit, state }) {
  //   return new Promise((resolve, reject) => {
  //     getInfo(state.token).then(response => {
  //       console.log('getInfo response: ', response)
  //       const { data } = response
  //       console.log('getInfo data: ', data)

  //       if (!data) {
  //         reject('Verification failed, please Login again.')
  //       }

  //       const { roles, name, avatar, introduction } = data

  //       // roles must be a non-empty array
  //       if (!roles || roles.length <= 0) {
  //         reject('getInfo: roles must be a non-null array!')
  //       }

  //       commit('SET_ROLES', roles)
  //       commit('SET_NAME', name)
  //       commit('SET_AVATAR', avatar)
  //       commit('SET_INTRODUCTION', introduction)
  //       resolve(data)
  //     }).catch(error => {
  //       reject(error)
  //     })
  //   })
  // },

  // user logout
  logout({ commit, state, dispatch }) {
    return new Promise((resolve, reject) => {
      logout({ token: state.token }).then(() => {
        commit('SET_TOKEN', '')
        commit('SET_REFRESH_TOKEN', '')
        commit('SET_ROLES', [])
        removeToken()
        // remover
        resetRouter()

        // reset visited views and cached views
        // to fixed https://github.com/PanJiaChen/vue-element-admin/issues/2485
        dispatch('tagsView/delAllViews', null, { root: true })

        resolve()
      }).catch(error => {
        reject(error)
      })
    })
  },

  // remove token
  resetToken({ commit }) {
    return new Promise(resolve => {
      commit('SET_TOKEN', '')
      commit('SET_REFRESH_TOKEN', '')
      commit('SET_ROLES', [])
      removeToken()
      resolve()
    })
  },

  // dynamically modify permissions
  async changeRoles({ commit, dispatch }, role) {
    const token = role + '-token'

    commit('SET_TOKEN', token)

    // The server session continues to identify the signed-in user.

    const { roles } = await dispatch('getInfo')

    resetRouter()

    // generate accessible routes map based on roles
    const accessRoutes = await dispatch('permission/generateRoutes', roles, { root: true })
    // dynamically add accessible routes
    router.addRoutes(accessRoutes)

    // reset visited views and cached views
    dispatch('tagsView/delAllViews', null, { root: true })
  }
}

export default {
  namespaced: true,
  state,
  mutations,
  actions
}
