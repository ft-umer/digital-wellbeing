import AsyncStorage from '@react-native-async-storage/async-storage';

export interface AppUsage {
  id?: string;
  user_id?: string;
  app_name: string;
  package_name: string;
  usage_duration: number;
  last_used: string;
  date: string;
  icon?: string; // Base64 encoded PNG icon
}

export interface Prediction {
  id?: string;
  user_id?: string;
  predicted_usage: number;
  risk_level: string;
  prediction_date: string;
}

export interface Reward {
  id?: string;
  user_id?: string;
  points: number;
  reward_type: string;
  description: string;
  earned_at?: string;
}

export interface UserGoal {
  id?: string;
  user_id?: string;
  daily_limit: number;
  updated_at?: string;
}

const keys = {
  appUsage: 'dw_app_usage',
  predictions: 'dw_predictions',
  rewards: 'dw_rewards',
  userGoals: 'dw_user_goals',
};

const getData = async <T>(key: string): Promise<T[]> => {
  try {
    const json = await AsyncStorage.getItem(key);
    return json ? JSON.parse(json) : [];
  } catch { return []; }
};

const saveData = async <T>(key: string, data: T[]) => {
  await AsyncStorage.setItem(key, JSON.stringify(data));
};

const genId = () => Math.random().toString(36).substring(2, 12);

export const api = {
  // ── App Usage ────────────────────────────────────────────────────────────
  async getAppUsage(userId: string, date?: string): Promise<AppUsage[]> {
    let data = (await getData<AppUsage>(keys.appUsage)).filter(u => u.user_id === userId);
    if (date) data = data.filter(u => u.date === date);
    return data.sort((a, b) => b.usage_duration - a.usage_duration);
  },

  async addAppUsage(usage: AppUsage): Promise<AppUsage> {
    const data = await getData<AppUsage>(keys.appUsage);
    usage.id = genId();
    data.push(usage);
    await saveData(keys.appUsage, data);
    return usage;
  },

  async upsertAppUsage(usage: AppUsage): Promise<AppUsage> {
    const data = await getData<AppUsage>(keys.appUsage);
    const idx = data.findIndex(
      u => u.user_id === usage.user_id &&
           u.package_name === usage.package_name &&
           u.date === usage.date
    );
    if (idx >= 0) {
      data[idx] = { ...data[idx], ...usage };
      await saveData(keys.appUsage, data);
      return data[idx];
    }
    usage.id = genId();
    data.push(usage);
    await saveData(keys.appUsage, data);
    return usage;
  },

  async getTodayTotalUsage(userId: string): Promise<number> {
    const today = new Date().toISOString().split('T')[0];
    const data = await api.getAppUsage(userId, today);
    return data.reduce((sum, item) => sum + item.usage_duration, 0);
  },

  async getLast7DaysUsage(userId: string): Promise<{ date: string; total: number }[]> {
    const result = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const date = d.toISOString().split('T')[0];
      const apps = await api.getAppUsage(userId, date);
      const total = apps.reduce((s, a) => s + a.usage_duration, 0);
      result.push({ date, total });
    }
    return result;
  },

  async clearTodayUsage(userId: string): Promise<void> {
    const today = new Date().toISOString().split('T')[0];
    const data = await getData<AppUsage>(keys.appUsage);
    await saveData(keys.appUsage, data.filter(u => !(u.user_id === userId && u.date === today)));
  },

  // ── Predictions ──────────────────────────────────────────────────────────
  async getPredictions(userId: string): Promise<Prediction[]> {
    const data = (await getData<Prediction>(keys.predictions)).filter(p => p.user_id === userId);
    return data.sort((a, b) => new Date(b.prediction_date).getTime() - new Date(a.prediction_date).getTime()).slice(0, 7);
  },

  async addPrediction(prediction: Prediction): Promise<Prediction> {
    const data = await getData<Prediction>(keys.predictions);
    // Remove existing prediction for same date+user
    const filtered = data.filter(p => !(p.user_id === prediction.user_id && p.prediction_date === prediction.prediction_date));
    prediction.id = genId();
    filtered.push(prediction);
    await saveData(keys.predictions, filtered);
    return prediction;
  },

  // ── Rewards ──────────────────────────────────────────────────────────────
  async getRewards(userId: string): Promise<Reward[]> {
    const data = (await getData<Reward>(keys.rewards)).filter(r => r.user_id === userId);
    return data.sort((a, b) => new Date(b.earned_at!).getTime() - new Date(a.earned_at!).getTime());
  },

  async addReward(reward: Reward): Promise<Reward> {
    const data = await getData<Reward>(keys.rewards);
    reward.id = genId();
    reward.earned_at = new Date().toISOString();
    data.push(reward);
    await saveData(keys.rewards, data);
    return reward;
  },

  async getTotalPoints(userId: string): Promise<number> {
    const rewards = await api.getRewards(userId);
    return rewards.reduce((sum, r) => sum + r.points, 0);
  },

  async hasTodayReward(userId: string, rewardType: string): Promise<boolean> {
    const today = new Date().toISOString().split('T')[0];
    const rewards = await api.getRewards(userId);
    return rewards.some(r => r.reward_type === rewardType && r.earned_at?.startsWith(today));
  },

  // ── User Goals ───────────────────────────────────────────────────────────
  async getUserGoal(userId: string): Promise<UserGoal | null> {
    const data = await getData<UserGoal>(keys.userGoals);
    return data.find(g => g.user_id === userId) || null;
  },

  async setUserGoal(userId: string, dailyLimit: number): Promise<UserGoal> {
    const data = await getData<UserGoal>(keys.userGoals);
    const idx = data.findIndex(g => g.user_id === userId);
    const goal: UserGoal = { user_id: userId, daily_limit: dailyLimit, updated_at: new Date().toISOString() };
    if (idx >= 0) data[idx] = goal;
    else { goal.id = genId(); data.push(goal); }
    await saveData(keys.userGoals, data);
    return goal;
  },

  // ── Seed demo data ───────────────────────────────────────────────────────
  async seedDemoDataIfEmpty(userId: string): Promise<void> {
    const existing = await api.getAppUsage(userId);
    if (existing.length > 0) return;

    const apps = [
      { app_name: 'YouTube', package_name: 'com.google.youtube' },
      { app_name: 'Instagram', package_name: 'com.instagram.android' },
      { app_name: 'WhatsApp', package_name: 'com.whatsapp' },
      { app_name: 'TikTok', package_name: 'com.zhiliaoapp.musically' },
      { app_name: 'Chrome', package_name: 'com.android.chrome' },
    ];
    const durations = [5400000, 3600000, 2700000, 1800000, 900000];

    for (let day = 6; day >= 0; day--) {
      const d = new Date();
      d.setDate(d.getDate() - day);
      const date = d.toISOString().split('T')[0];
      for (let i = 0; i < apps.length; i++) {
        const variance = 0.7 + Math.random() * 0.6;
        await api.addAppUsage({
          user_id: userId,
          app_name: apps[i].app_name,
          package_name: apps[i].package_name,
          usage_duration: Math.round(durations[i] * variance),
          last_used: new Date().toISOString(),
          date,
        });
      }
    }

    // Seed some rewards
    const rewardTypes = [
      { points: 50, reward_type: 'daily_goal', description: 'Stayed within daily limit!' },
      { points: 200, reward_type: 'weekly_streak', description: '7-day streak achieved! 🔥' },
      { points: 100, reward_type: 'usage_reduction', description: 'Reduced usage by 20%! 📉' },
    ];
    for (const r of rewardTypes) {
      await api.addReward({ user_id: userId, ...r });
    }

    // Set default goal
    await api.setUserGoal(userId, 7200000);
  },
};
