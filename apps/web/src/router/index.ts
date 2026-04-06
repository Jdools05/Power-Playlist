/**
 * Vue Router configuration for Power Playlist
 * 
 * Defines routes for all main application views with support for
 * query parameters and browser back/forward navigation.
 */

import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router';

const routes: RouteRecordRaw[] = [
  {
    path: '/',
    redirect: '/playlists'
  },
  {
    path: '/playlists',
    name: 'playlists',
    component: { template: '<div />' },
    meta: { section: 'playlists' }
  },
  {
    path: '/playlists/new',
    name: 'playlist-create',
    component: { template: '<div />' },
    meta: { section: 'playlists' }
  },
  {
    path: '/playlists/:id',
    name: 'playlist-detail',
    component: { template: '<div />' },
    meta: { section: 'playlists' }
  },
  {
    path: '/playlists/:id/edit',
    name: 'playlist-edit',
    component: { template: '<div />' },
    meta: { section: 'playlists' }
  },
  {
    path: '/songs',
    name: 'songs',
    component: { template: '<div />' },
    meta: { section: 'songs' }
  },
  {
    path: '/songs/new',
    name: 'song-create',
    component: { template: '<div />' },
    meta: { section: 'songs' }
  },
  {
    path: '/songs/:id/edit',
    name: 'song-edit',
    component: { template: '<div />' },
    meta: { section: 'songs' }
  },
  {
    path: '/tags',
    name: 'tags',
    component: { template: '<div />' },
    meta: { section: 'tags' }
  },
  {
    path: '/classes',
    name: 'classes',
    component: { template: '<div />' },
    meta: { section: 'classes' }
  },
  {
    path: '/settings',
    name: 'settings',
    component: { template: '<div />' },
    meta: { section: 'settings' }
  },
  {
    path: '/spotify',
    name: 'spotify',
    component: { template: '<div />' },
    meta: { section: 'spotify' }
  }
];

const router = createRouter({
  history: createWebHistory(),
  routes
});

export default router;
