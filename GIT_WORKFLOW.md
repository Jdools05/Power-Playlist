# Git Workflow - Power Playlist

## ✅ Branch Organization (Updated 2026-04-05)

### Main Branches

1. **`main`** - Production Branch
   - Currently deployed to production with K8s
   - Only merge from `develop` when ready for production release
   - Protected, stable, production-ready code

2. **`develop`** - Stable Development Branch
   - Integration branch for completed features
   - Should be stable and tested
   - Merge to `main` when ready for production deployment

3. **`spotify-milestone`** - Spotify Feature Milestone
   - Contains all Spotify-related work (#26, #27, #28)
   - Contains K8s deployment configurations (#35)
   - Use this branch as base for new Spotify features
   - Will eventually merge to `develop` → `main`

### Feature Branches

Pattern: `{issue-number}-{brief-description}`

Examples:
- `26-spotify-setup-auth-config-and-data-model`
- `27-backend-oauth-flow-login-callback-refresh-disconnect`
- `28-spotify-service-layer-core-api-endpoints`

---

## 🔄 Recommended Workflow

### For New Spotify Features

```bash
# 1. Start from spotify-milestone
git checkout spotify-milestone
git pull origin spotify-milestone

# 2. Create feature branch
git checkout -b 29-new-spotify-feature

# 3. Make changes, commit
git add .
git commit -m "Add new Spotify feature"

# 4. Push feature branch
git push origin 29-new-spotify-feature

# 5. Create PR: 29-new-spotify-feature → spotify-milestone
# 6. After merge, delete feature branch
git branch -d 29-new-spotify-feature
```

### For General (Non-Spotify) Features

```bash
# 1. Start from develop
git checkout develop
git pull origin develop

# 2. Create feature branch
git checkout -b 40-general-feature

# 3. Make changes, commit
git add .
git commit -m "Add general feature"

# 4. Push and create PR to develop
git push origin 40-general-feature

# 5. Create PR: 40-general-feature → develop
```

### Releasing Spotify Features to Production

When Spotify milestone is ready for production:

```bash
# 1. Merge spotify-milestone to develop
git checkout develop
git pull origin develop
git merge --no-ff spotify-milestone -m "Merge Spotify milestone"
git push origin develop

# 2. Test on develop

# 3. Merge develop to main (production)
git checkout main
git pull origin main
git merge --no-ff develop -m "Release Spotify features"
git push origin main

# 4. Deploy to production
```

---

## 📊 Current State

### What's in Each Branch

**main (Production)**
- Base application
- K8s deployment (#35)
- Spotify setup (#26)
- Status: ✅ Deployed to production

**develop (Stable)**
- Everything in main
- Plus: Spotify OAuth (#27)
- Status: ✅ Stable, ready for testing

**spotify-milestone (Feature Milestone)**
- Everything in develop
- Plus: Spotify service layer (#28) with retry logic and tests
- Status: ✅ Complete Spotify implementation
- Contains:
  - Spotify OAuth setup and config (#26)
  - Spotify OAuth flow (#27)
  - Spotify API service with retry logic (#28)
  - K8s deployment configurations (#35)

---

## 🎯 PR Strategy

### To Avoid Conflicts and Duplicates

1. **Check which branch has the feature**
   ```bash
   # See what's in each branch
   git log --oneline spotify-milestone
   git log --oneline develop
   git log --oneline main
   ```

2. **Choose the right target branch**
   - Spotify work → `spotify-milestone`
   - General work → `develop`
   - Hotfix → `main` (then merge back to develop)

3. **Pull before creating branch**
   ```bash
   git checkout spotify-milestone
   git pull origin spotify-milestone
   git checkout -b new-feature
   ```

4. **Keep feature branches short-lived**
   - Create branch
   - Make changes
   - Create PR
   - Merge and delete within days, not weeks

---

## 🚨 Avoiding Common Issues

### Issue: "This PR has conflicts"
**Cause**: Base branch moved ahead while you were working

**Solution**:
```bash
# Update your feature branch
git checkout your-feature-branch
git fetch origin
git merge origin/spotify-milestone  # or develop/main depending on target
# Resolve conflicts if any
git push origin your-feature-branch
```

### Issue: "I merged to wrong branch"
**Solution**: See "Branch Cleanup" section below

### Issue: "I committed to wrong branch"
**Solution**:
```bash
# Move commits to new branch
git branch new-branch-name
git reset --hard origin/current-branch
git checkout new-branch-name
git push origin new-branch-name
```

---

## 🧹 Cleanup Commands

### List all local branches
```bash
git branch -vv
```

### Delete merged feature branches
```bash
# Delete local branch
git branch -d branch-name

# Delete remote branch
git push origin --delete branch-name
```

### See what's merged
```bash
# Branches merged to spotify-milestone
git branch --merged spotify-milestone

# Branches NOT merged to spotify-milestone
git branch --no-merged spotify-milestone
```

---

## 📝 Quick Reference

### Current Branch
```bash
git branch --show-current
```

### Switch Branches
```bash
git checkout branch-name
```

### Update Branch
```bash
git pull origin branch-name
```

### See Differences
```bash
# What's in spotify-milestone but not in develop
git log develop..spotify-milestone --oneline

# What's in develop but not in main
git log main..develop --oneline
```

### Create PR via GitHub CLI
```bash
gh pr create --base spotify-milestone --head your-feature-branch --title "Title" --body "Description"
```

---

## 🎓 Best Practices

1. **Always pull before creating a new branch**
   ```bash
   git checkout spotify-milestone
   git pull origin spotify-milestone
   git checkout -b new-feature
   ```

2. **Commit often with clear messages**
   ```bash
   git commit -m "Add retry logic to Spotify service"
   ```

3. **Push regularly**
   ```bash
   git push origin your-feature-branch
   ```

4. **Keep branches focused**
   - One feature = one branch = one PR
   - Don't mix unrelated changes

5. **Delete branches after merge**
   - Keeps branch list clean
   - Prevents confusion

6. **Use descriptive branch names**
   - ✅ `29-spotify-playlist-import`
   - ❌ `fix`, `test`, `temp`

---

## 📋 Checklist for New Feature

- [ ] Pull latest from target branch (spotify-milestone or develop)
- [ ] Create feature branch with issue number
- [ ] Make changes and commit with clear messages
- [ ] Push feature branch to origin
- [ ] Create PR to correct target branch
- [ ] Wait for review/approval (or self-merge if solo)
- [ ] Merge PR
- [ ] Delete feature branch locally and remotely
- [ ] Pull updated target branch

---

## Summary

**Your workflow is now organized:**
- ✅ `main` = Production (with K8s deployed)
- ✅ `develop` = Stable development
- ✅ `spotify-milestone` = All Spotify + K8s work together
- ✅ Feature branches = Individual issues

**Going forward:**
- Spotify work → branch from `spotify-milestone`
- General work → branch from `develop`
- Always pull before branching
- Target PRs to the correct base branch
- Delete branches after merge

This should eliminate duplicate work and make PRs much clearer!
