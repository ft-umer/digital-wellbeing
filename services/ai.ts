import AsyncStorage from '@react-native-async-storage/async-storage';
import Constants from 'expo-constants';
import { api, AppUsage } from './api';

// AI Service Configuration - Get API key from environment or Constants
const getAIConfig = () => {
    let apiKey = Constants.expoConfig?.extra?.geminiApiKey;
    if (!apiKey) apiKey = process.env.EXPO_PUBLIC_GEMINI_API_KEY;
    return {
        apiKey,
        baseURL: 'https://generativelanguage.googleapis.com/v1beta/models',
        model: 'gemini-2.0-flash',
    };
};

const AI_CONFIG = getAIConfig();

export interface VulnerabilityPattern {
    id?: string;
    user_id: string;
    trigger_type: 'time' | 'frequency' | 'duration';
    trigger_value: string; // e.g., "22:00-02:00" for time, "5" for frequency
    app_pattern: string; // e.g., "social_media", "video"
    confidence: number; // 0-1
    last_updated: string;
}

export interface Nudge {
    id?: string;
    user_id: string;
    type: 'break' | 'limit' | 'habit' | 'motivation';
    message: string;
    triggered_at: string;
    shown: boolean;
    app_context?: string;
}

export interface PersonalizedSuggestion {
    id?: string;
    user_id: string;
    suggestion_type: 'app_limit' | 'break_reminder' | 'alternative_activity';
    content: string;
    based_on_usage: boolean;
    created_at: string;
}

const keys = {
    vulnerabilityPatterns: 'dw_vulnerability_patterns',
    nudges: 'dw_nudges',
    suggestions: 'dw_suggestions',
    userPreferences: 'dw_user_preferences',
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

// App categorization for pattern recognition
const APP_CATEGORIES = {
    social_media: ['com.instagram.android', 'com.facebook.katana', 'com.twitter.android', 'com.snapchat.android', 'com.zhiliaoapp.musically'],
    video: ['com.google.youtube', 'com.zhiliaoapp.musically'],
    messaging: ['com.whatsapp', 'com.facebook.orca', 'com.google.android.apps.messaging'],
    browsing: ['com.android.chrome', 'org.mozilla.firefox'],
    entertainment: ['com.netflix.mediaclient', 'com.spotify.music', 'com.google.android.youtube'],
};

const getAppCategory = (packageName: string): string => {
    for (const [category, packages] of Object.entries(APP_CATEGORIES)) {
        if (packages.includes(packageName)) return category;
    }
    return 'other';
};

export const aiService = {
    // ── AI-Powered Analysis ────────────────────────────────────────────────────
    async generateAISuggestions(userId: string): Promise<PersonalizedSuggestion[]> {
        try {
            console.log('[AI] generateAISuggestions: Starting for user', userId);
            const userData = await this.getUserDataForAI(userId);
            console.log('[AI] getUserDataForAI: Success, building prompt');

            const prompt = this.buildSuggestionPrompt(userData);
            console.log('[AI] buildSuggestionPrompt: Prompt built, calling API');

            const aiResponse = await this.callAI(prompt);
            console.log('[AI] callAI: Received response, parsing');

            const suggestions = this.parseAISuggestions(aiResponse, userId);
            console.log('[AI] parseAISuggestions: Parsed', suggestions.length, 'suggestions');

            return suggestions;
        } catch (error: any) {
            console.error('[AI] generateAISuggestions failed:', error.message);
            return this.generateFallbackSuggestions(userId);
        }
    },

    async generateAINudges(userId: string): Promise<Nudge[]> {
        try {
            console.log('[AI] generateAINudges: Starting for user', userId);
            const userData = await this.getUserDataForAI(userId);
            console.log('[AI] getUserDataForAI: Success, building prompt');

            const prompt = this.buildNudgePrompt(userData);
            console.log('[AI] buildNudgePrompt: Prompt built, calling API');

            const aiResponse = await this.callAI(prompt);
            console.log('[AI] callAI: Received response, parsing');

            const nudges = this.parseAINudges(aiResponse, userId);
            console.log('[AI] parseAINudges: Parsed', nudges.length, 'nudges');

            return nudges;
        } catch (error: any) {
            console.error('[AI] generateAINudges failed:', error.message);
            return this.generateFallbackNudges(userId);
        }
    },

    async analyzePatternsWithAI(userId: string): Promise<VulnerabilityPattern[]> {
        try {
            console.log('[AI] analyzePatternsWithAI: Starting for user', userId);
            const userData = await this.getUserDataForAI(userId);
            console.log('[AI] getUserDataForAI: Success, building prompt');

            const prompt = this.buildPatternAnalysisPrompt(userData);
            console.log('[AI] buildPatternAnalysisPrompt: Prompt built, calling API');

            const aiResponse = await this.callAI(prompt);
            console.log('[AI] callAI: Received response, parsing');

            const patterns = this.parseAIPatterns(aiResponse, userId);
            console.log('[AI] parseAIPatterns: Parsed', patterns.length, 'patterns');

            return patterns;
        } catch (error: any) {
            console.error('[AI] analyzePatternsWithAI failed:', error.message);
            return this.generateFallbackPatterns(userId);
        }
    },

    // ── AI Helper Functions ───────────────────────────────────────────────────
 async callAI(prompt: string): Promise<string> {
    const apiKey = process.env.EXPO_PUBLIC_GROQ_API_KEY;
    if (!apiKey) throw new Error('Groq API key not configured');

    const response = await fetch('https://api.groq.com/openai/v1/chat/completions', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`,
        },
        body: JSON.stringify({
            model: 'llama-3.1-8b-instant', // free, fast
            messages: [{ role: 'user', content: prompt }],
            max_tokens: 1000,
            temperature: 0.7,
        }),
    });

    const data = await response.json();

    if (!response.ok) {
        console.log('Groq Error:', JSON.stringify(data, null, 2));
        throw new Error(data.error?.message || 'Groq API error');
    }

    return data.choices?.[0]?.message?.content || '';
},

    async getUserDataForAI(userId: string): Promise<any> {
        console.log('[AI] getUserDataForAI: Fetching data for user', userId);
        const [weeklyUsage, todayUsage, goal, rewards] = await Promise.all([
            api.getLast7DaysUsage(userId),
            api.getAppUsage(userId, new Date().toISOString().split('T')[0]),
            api.getUserGoal(userId),
            api.getRewards(userId),
        ]);

        const totalToday = todayUsage.reduce((sum, u) => sum + u.usage_duration, 0);
        const limit = goal?.daily_limit ?? 7200000;
        const usagePercent = (totalToday / limit) * 100;

        // Get top apps
        const appUsage = new Map<string, number>();
        todayUsage.forEach(u => {
            appUsage.set(u.app_name, (appUsage.get(u.app_name) || 0) + u.usage_duration);
        });
        const topApps = Array.from(appUsage.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 5)
            .map(([name, duration]) => ({ name, duration }));

        // Current time context
        const now = new Date();
        const hour = now.getHours();
        const isLateNight = hour >= 22 || hour <= 2;
        const isEvening = hour >= 18 && hour < 22;
        const isWorkHours = hour >= 9 && hour <= 17;

        const userData = {
            weeklyUsage,
            todayUsage: totalToday,
            limit,
            usagePercent,
            topApps,
            totalPoints: rewards.reduce((sum, r) => sum + r.points, 0),
            timeContext: { hour, isLateNight, isEvening, isWorkHours },
            recentActivity: todayUsage.filter(u => {
                const minutesAgo = (now.getTime() - new Date(u.last_used).getTime()) / (1000 * 60);
                return minutesAgo <= 60;
            }),
        };

        console.log('[AI] getUserDataForAI: Data collected', {
            totalToday: Math.round(userData.todayUsage / 60000) + 'min',
            topAppsCount: topApps.length,
            weeklyDataPoints: weeklyUsage.length,
            hour: hour,
        });

        return userData;
    },

    async learnVulnerabilityPatterns(userId: string): Promise<void> {
        const patterns = await getData<VulnerabilityPattern>(keys.vulnerabilityPatterns);
        const userPatterns = patterns.filter(p => p.user_id === userId);

        // Analyze last 7 days of usage
        const weeklyUsage = await api.getLast7DaysUsage(userId);
        const allUsage = await api.getAppUsage(userId);

        // Learn time-based patterns (late night usage)
        const lateNightUsage = allUsage.filter(u => {
            const hour = new Date(u.last_used).getHours();
            return hour >= 22 || hour <= 2;
        });

        if (lateNightUsage.length > 5) {
            const existing = userPatterns.find(p => p.trigger_type === 'time' && p.trigger_value === '22:00-02:00');
            if (!existing) {
                userPatterns.push({
                    user_id: userId,
                    trigger_type: 'time',
                    trigger_value: '22:00-02:00',
                    app_pattern: 'any',
                    confidence: Math.min(lateNightUsage.length / 20, 1),
                    last_updated: new Date().toISOString(),
                });
            }
        }

        // Learn frequency patterns (rapid app switching)
        const todayUsage = allUsage.filter(u => u.date === new Date().toISOString().split('T')[0]);
        const socialApps = todayUsage.filter(u => getAppCategory(u.package_name) === 'social_media');

        if (socialApps.length >= 3) {
            const existing = userPatterns.find(p => p.trigger_type === 'frequency' && p.app_pattern === 'social_media');
            if (!existing) {
                userPatterns.push({
                    user_id: userId,
                    trigger_type: 'frequency',
                    trigger_value: socialApps.length.toString(),
                    app_pattern: 'social_media',
                    confidence: Math.min(socialApps.length / 10, 1),
                    last_updated: new Date().toISOString(),
                });
            }
        }

        await saveData(keys.vulnerabilityPatterns, userPatterns);
    },

    buildSuggestionPrompt(userData: any): string {
        return `You are an AI wellness coach analyzing a user's digital habits. Based on this data, generate 3 personalized, actionable suggestions to improve their digital well-being:

USER DATA:
- Daily limit: ${Math.round(userData.limit / 60000)} minutes
- Today's usage: ${Math.round(userData.todayUsage / 60000)} minutes (${userData.usagePercent.toFixed(1)}% of limit)
- Top apps today: ${userData.topApps.map((app: any) => `${app.name} (${Math.round(app.duration / 60000)}min)`).join(', ')}
- Total reward points: ${userData.totalPoints}
- Time context: ${userData.timeContext.hour}:00 (${userData.timeContext.isLateNight ? 'late night' : userData.timeContext.isEvening ? 'evening' : userData.timeContext.isWorkHours ? 'work hours' : 'other time'})
- Recent activity (last hour): ${userData.recentActivity.length} app interactions

REQUIREMENTS:
1. Make suggestions specific and actionable with clear steps
2. Consider the current time context for relevance
3. Focus on building healthy habits, not just restrictions
4. Include variety: app limits, break reminders, alternative activities
5. Keep each suggestion under 100 words
6. Make them encouraging and positive

Return in JSON format:
{
  "suggestions": [
    {
      "type": "app_limit|break_reminder|alternative_activity",
      "title": "Brief title",
      "content": "Detailed actionable suggestion with specific steps",
      "actionSteps": ["Step 1", "Step 2", "Step 3"]
    }
  ]
}`;
    },

    buildNudgePrompt(userData: any): string {
        const recentAppOpens = userData.recentActivity.length;
        const isOverLimit = userData.usagePercent > 100;
        const isNearLimit = userData.usagePercent > 80;

        return `You are an AI wellness assistant. Generate contextual nudges based on current user behavior:

USER CONTEXT:
- Current usage: ${userData.usagePercent.toFixed(1)}% of daily limit
- Recent activity: ${recentAppOpens} app interactions in last hour
- Time: ${userData.timeContext.hour}:00 (${userData.timeContext.isLateNight ? 'late night' : userData.timeContext.isEvening ? 'evening' : 'daytime'})
- Top app: ${userData.topApps[0]?.name || 'N/A'}

GENERATE NUDGES FOR CURRENT SITUATION:
${userData.timeContext.isLateNight ? '- Late night scrolling detected' : ''}
${recentAppOpens >= 5 ? '- Frequent app switching detected' : ''}
${isOverLimit ? '- Daily limit exceeded' : isNearLimit ? '- Approaching daily limit' : ''}

REQUIREMENTS:
- Generate 1-3 relevant nudges for current context
- Make them timely and contextual
- Include specific, actionable advice
- Keep messages encouraging, not punitive
- Consider time of day for appropriateness

Return in JSON format:
{
  "nudges": [
    {
      "type": "break|limit|habit|motivation",
      "message": "Personalized nudge message with specific advice",
      "urgency": "low|medium|high",
      "actionableSteps": ["What to do next", "Alternative suggestion"]
    }
  ]
}`;
    },

    buildPatternAnalysisPrompt(userData: any): string {
        return `Analyze this user's digital usage patterns and identify vulnerability triggers:

WEEKLY DATA: ${userData.weeklyUsage.map((d: any) => `${d.date}: ${Math.round(d.total / 60000)}min`).join(', ')}

TODAY'S PATTERN:
- Total usage: ${Math.round(userData.todayUsage / 60000)} minutes
- Top apps: ${userData.topApps.slice(0, 3).map((app: any) => app.name).join(', ')}
- Time context: ${userData.timeContext.hour}:00

IDENTIFY PATTERNS:
1. Time-based vulnerabilities (late night, work breaks, etc.)
2. Behavioral triggers (frequent switching, specific apps)
3. Contextual patterns (stress responses, boredom indicators)

Return in JSON format:
{
  "patterns": [
    {
      "triggerType": "time|frequency|duration|context",
      "triggerValue": "specific trigger (e.g., '22:00-02:00', '5+ apps/hour')",
      "appPattern": "affected apps or 'any'",
      "confidence": 0.0-1.0,
      "description": "Clear explanation of the pattern",
      "recommendation": "Specific actionable advice"
    }
  ]
}`;
    },

    parseAISuggestions(aiResponse: string, userId: string): PersonalizedSuggestion[] {
        try {
            const extractJSON = (text: string) => {
                try {
                    const match = text.match(/\{[\s\S]*\}/);
                    if (!match) return null;
                    return JSON.parse(match[0]);
                } catch {
                    return null;
                }
            };
            const parsed = extractJSON(aiResponse);
            if (!parsed) return [];
            return parsed.suggestions.map((s: any, i: number) => ({
                user_id: userId,
                suggestion_type: s.type,
                content: `${s.title}\n\n${s.content}\n\nAction Steps:\n${s.actionSteps.map((step: string, idx: number) => `${idx + 1}. ${step}`).join('\n')}`,
                based_on_usage: true,
                created_at: new Date().toISOString(),
            }));
        } catch (error) {
            console.warn('Failed to parse AI suggestions:', error);
            return [];
        }
    },

    parseAINudges(aiResponse: string, userId: string): Nudge[] {
        try {
            const parsed = JSON.parse(aiResponse);
            return parsed.nudges.map((n: any) => ({
                user_id: userId,
                type: n.type,
                message: n.message,
                triggered_at: new Date().toISOString(),
                shown: false,
            }));
        } catch (error) {
            console.warn('Failed to parse AI nudges:', error);
            return [];
        }
    },

    parseAIPatterns(aiResponse: string, userId: string): VulnerabilityPattern[] {
        try {
            const parsed = JSON.parse(aiResponse);
            return parsed.patterns.map((p: any) => ({
                user_id: userId,
                trigger_type: p.triggerType,
                trigger_value: p.triggerValue,
                app_pattern: p.appPattern,
                confidence: p.confidence,
                last_updated: new Date().toISOString(),
            }));
        } catch (error) {
            console.warn('Failed to parse AI patterns:', error);
            return [];
        }
    },

    generateFallbackSuggestions(userId: string): PersonalizedSuggestion[] {
        return [
            {
                user_id: userId,
                suggestion_type: 'break_reminder',
                content: 'Take a mindful break: Step away from your screen for 5 minutes. Try deep breathing or a short walk.',
                based_on_usage: false,
                created_at: new Date().toISOString(),
            },
            {
                user_id: userId,
                suggestion_type: 'alternative_activity',
                content: 'Consider a non-digital activity: Read a book, call a friend, or practice a hobby you enjoy.',
                based_on_usage: false,
                created_at: new Date().toISOString(),
            },
        ];
    },

    generateFallbackNudges(userId: string): Nudge[] {
        const now = new Date();
        const hour = now.getHours();

        if (hour >= 22 || hour <= 2) {
            return [{
                user_id: userId,
                type: 'break',
                message: 'It\'s late night - time for a digital detox. Consider reading or meditating instead.',
                triggered_at: new Date().toISOString(),
                shown: false,
            }];
        }

        return [];
    },

    generateFallbackPatterns(userId: string): VulnerabilityPattern[] {
        return [];
    },

    async getVulnerabilityPatterns(userId: string): Promise<VulnerabilityPattern[]> {
        const patterns = await getData<VulnerabilityPattern>(keys.vulnerabilityPatterns);
        return patterns.filter(p => p.user_id === userId);
    },

    // ── Nudge Generation ────────────────────────────────────────────────────
    async generateNudges(userId: string): Promise<Nudge[]> {
        const nudges = await getData<Nudge>(keys.nudges);
        const userNudges = nudges.filter(n => n.user_id === userId && !n.shown);

        const today = new Date().toISOString().split('T')[0];
        const todayUsage = await api.getAppUsage(userId, today);
        const patterns = await this.getVulnerabilityPatterns(userId);

        // Check for late night usage
        const currentHour = new Date().getHours();
        const isLateNight = currentHour >= 22 || currentHour <= 2;
        const lateNightPattern = patterns.find(p => p.trigger_type === 'time' && p.trigger_value === '22:00-02:00');

        if (isLateNight && lateNightPattern && lateNightPattern.confidence > 0.5) {
            const recentUsage = todayUsage.filter(u => {
                const usageHour = new Date(u.last_used).getHours();
                return usageHour >= 22 || usageHour <= 2;
            });

            if (recentUsage.length > 0 && !userNudges.some(n => n.type === 'break' && n.triggered_at.startsWith(today))) {
                userNudges.push({
                    user_id: userId,
                    type: 'break',
                    message: "It's late night - a time when you're most vulnerable to excessive scrolling. Consider winding down with a relaxing activity instead.",
                    triggered_at: new Date().toISOString(),
                    shown: false,
                });
            }
        }

        // Check for rapid social media usage
        const socialMediaUsage = todayUsage.filter(u => getAppCategory(u.package_name) === 'social_media');
        const frequencyPattern = patterns.find(p => p.trigger_type === 'frequency' && p.app_pattern === 'social_media');

        if (frequencyPattern && socialMediaUsage.length >= parseInt(frequencyPattern.trigger_value)) {
            const recentOpens = socialMediaUsage.filter(u => {
                const minutesAgo = (Date.now() - new Date(u.last_used).getTime()) / (1000 * 60);
                return minutesAgo <= 30;
            });

            if (recentOpens.length >= 3 && !userNudges.some(n => n.type === 'habit' && n.triggered_at.startsWith(today))) {
                userNudges.push({
                    user_id: userId,
                    type: 'habit',
                    message: `You've opened ${recentOpens.length} social apps in the last 30 minutes. This might be a sign of boredom or stress. Try a 2-minute breathing exercise?`,
                    triggered_at: new Date().toISOString(),
                    shown: false,
                    app_context: 'social_media',
                });
            }
        }

        // Check for approaching daily limit
        const totalUsage = todayUsage.reduce((sum, u) => sum + u.usage_duration, 0);
        const goal = await api.getUserGoal(userId);
        const limit = goal?.daily_limit ?? 7200000;
        const usagePercent = (totalUsage / limit) * 100;

        if (usagePercent >= 80 && usagePercent < 100 && !userNudges.some(n => n.type === 'limit' && n.triggered_at.startsWith(today))) {
            userNudges.push({
                user_id: userId,
                type: 'limit',
                message: `You're at ${Math.round(usagePercent)}% of your daily limit. Great job staying aware! Consider wrapping up soon.`,
                triggered_at: new Date().toISOString(),
                shown: false,
            });
        }

        await saveData(keys.nudges, userNudges);
        return userNudges;
    },

    async getActiveNudges(userId: string): Promise<Nudge[]> {
        const nudges = await getData<Nudge>(keys.nudges);
        return nudges.filter(n => n.user_id === userId && !n.shown);
    },

    async markNudgeShown(nudgeId: string): Promise<void> {
        const nudges = await getData<Nudge>(keys.nudges);
        const nudge = nudges.find(n => n.id === nudgeId);
        if (nudge) {
            nudge.shown = true;
            await saveData(keys.nudges, nudges);
        }
    },

    // ── Personalized Suggestions ─────────────────────────────────────────────
    async generateSuggestions(userId: string): Promise<PersonalizedSuggestion[]> {
        const suggestions = await getData<PersonalizedSuggestion>(keys.suggestions);
        const userSuggestions = suggestions.filter(s => s.user_id === userId);

        const today = new Date().toISOString().split('T')[0];
        const todayUsage = await api.getAppUsage(userId, today);
        const weeklyUsage = await api.getLast7DaysUsage(userId);

        // Generate app-specific limits based on usage patterns
        const appUsageMap = new Map<string, number>();
        todayUsage.forEach(u => {
            appUsageMap.set(u.app_name, (appUsageMap.get(u.app_name) || 0) + u.usage_duration);
        });

        const topApps = Array.from(appUsageMap.entries())
            .sort((a, b) => b[1] - a[1])
            .slice(0, 3);

        if (topApps.length > 0 && !userSuggestions.some(s => s.suggestion_type === 'app_limit' && s.created_at.startsWith(today))) {
            const [appName, usage] = topApps[0];
            const category = getAppCategory(todayUsage.find(u => u.app_name === appName)?.package_name || '');

            userSuggestions.push({
                user_id: userId,
                suggestion_type: 'app_limit',
                content: `Consider setting a daily limit for ${appName} (${category}). You've spent ${Math.round(usage / 60000)} minutes on it today.`,
                based_on_usage: true,
                created_at: new Date().toISOString(),
            });
        }

        // Suggest break reminders based on usage streaks
        const recentUsage = todayUsage.filter(u => {
            const minutesAgo = (Date.now() - new Date(u.last_used).getTime()) / (1000 * 60);
            return minutesAgo <= 60;
        });

        if (recentUsage.length >= 5 && !userSuggestions.some(s => s.suggestion_type === 'break_reminder' && s.created_at.startsWith(today))) {
            userSuggestions.push({
                user_id: userId,
                suggestion_type: 'break_reminder',
                content: 'You\'ve been active across multiple apps recently. Try the 20-20-20 rule: every 20 minutes, look at something 20 feet away for 20 seconds.',
                based_on_usage: true,
                created_at: new Date().toISOString(),
            });
        }

        // Suggest alternative activities based on time of day
        const currentHour = new Date().getHours();
        if (currentHour >= 20 && !userSuggestions.some(s => s.suggestion_type === 'alternative_activity' && s.created_at.startsWith(today))) {
            userSuggestions.push({
                user_id: userId,
                suggestion_type: 'alternative_activity',
                content: 'Evening time detected. Instead of screens, try reading a book, meditating, or spending time with family.',
                based_on_usage: false,
                created_at: new Date().toISOString(),
            });
        }

        await saveData(keys.suggestions, userSuggestions);
        return userSuggestions.slice(-5); // Keep only recent suggestions
    },

    async getSuggestions(userId: string): Promise<PersonalizedSuggestion[]> {
        const suggestions = await getData<PersonalizedSuggestion>(keys.suggestions);
        return suggestions.filter(s => s.user_id === userId).slice(-10);
    },

    // ── Smart Rewards ───────────────────────────────────────────────────────
    async checkAndAwardSmartRewards(userId: string): Promise<void> {
        const today = new Date().toISOString().split('T')[0];
        const goal = await api.getUserGoal(userId);
        const limit = goal?.daily_limit ?? 7200000;
        const todayUsage = await api.getAppUsage(userId, today);
        const totalUsage = todayUsage.reduce((sum, u) => sum + u.usage_duration, 0);

        // Award for staying under limit with high usage variety (indicating balanced digital life)
        if (totalUsage <= limit && totalUsage > limit * 0.5) {
            const uniqueApps = new Set(todayUsage.map(u => u.package_name)).size;
            if (uniqueApps >= 5) {
                const alreadyAwarded = await api.hasTodayReward(userId, 'balanced_usage');
                if (!alreadyAwarded) {
                    await api.addReward({
                        user_id: userId,
                        points: 75,
                        reward_type: 'balanced_usage',
                        description: 'Balanced digital life! Used multiple apps mindfully. 🌟',
                    });
                }
            }
        }

        // Award for early completion (finishing under limit before evening)
        const currentHour = new Date().getHours();
        if (totalUsage <= limit && currentHour < 18 && totalUsage > limit * 0.3) {
            const alreadyAwarded = await api.hasTodayReward(userId, 'early_completion');
            if (!alreadyAwarded) {
                await api.addReward({
                    user_id: userId,
                    points: 50,
                    reward_type: 'early_completion',
                    description: 'Early bird! Completed daily goals before evening. 🐦',
                });
            }
        }

        // Award for reducing usage compared to yesterday
        const yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        const yesterdayUsage = await api.getAppUsage(userId, yesterday.toISOString().split('T')[0]);
        const yesterdayTotal = yesterdayUsage.reduce((sum, u) => sum + u.usage_duration, 0);

        if (yesterdayTotal > 0 && totalUsage < yesterdayTotal * 0.8 && totalUsage <= limit) {
            const alreadyAwarded = await api.hasTodayReward(userId, 'usage_reduction');
            if (!alreadyAwarded) {
                const reductionPercent = Math.round((1 - totalUsage / yesterdayTotal) * 100);
                await api.addReward({
                    user_id: userId,
                    points: Math.min(reductionPercent * 2, 100),
                    reward_type: 'usage_reduction',
                    description: `Reduced usage by ${reductionPercent}% compared to yesterday! 📉`,
                });
            }
        }
    },
};