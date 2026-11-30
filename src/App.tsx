/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import {
  UserProfile,
  StationId,
  CommunityPost,
  Quest,
  DigitalCard,
  Coupon,
  ChatMessage,
} from './types';
import { STATIONS, DIGITAL_CARDS, INITIAL_USER, INITIAL_POSTS, INITIAL_QUESTS, COUPONS } from './data/mockData';
import {
  loadUserProfile,
  saveUserProfile,
  loadPosts,
  savePosts,
  loadQuests,
  saveQuests,
  loadDigitalCards,
  saveDigitalCards,
  loadCoupons,
  saveCoupons,
  loadChats,
  saveChats,
  getTodayDateString,
  getYesterdayDateString,
} from './utils/storage';

import { Header } from './components/Header';
import { Navigation, NavTab } from './components/Navigation';
import { StationWaitHub } from './components/StationWaitHub';
import { TimelineView } from './components/TimelineView';
import { QuestQuizView } from './components/QuestQuizView';
import { CardGachaView } from './components/CardGachaView';
import { CouponShopView } from './components/CouponShopView';
import { LeaderboardView } from './components/LeaderboardView';
import { ProfileModal } from './components/ProfileModal';
import { HelpModal } from './components/HelpModal';
import { Sparkles, Heart, HelpCircle } from 'lucide-react';

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('hub');
  const [user, setUser] = useState<UserProfile>(loadUserProfile);
  const [posts, setPosts] = useState<CommunityPost[]>(loadPosts);
  const [quests, setQuests] = useState<Quest[]>(loadQuests);
  const [cards, setCards] = useState<DigitalCard[]>(loadDigitalCards);
  const [coupons, setCoupons] = useState<Coupon[]>(loadCoupons);
  const [activeStationId, setActiveStationId] = useState<StationId>(user.currentStation || 'aburatsu');
  const [chats, setChats] = useState<ChatMessage[]>(() => loadChats(activeStationId));

  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [isHelpModalOpen, setIsHelpModalOpen] = useState(false);

  // Sync station chats when station changes
  useEffect(() => {
    setChats(loadChats(activeStationId));
  }, [activeStationId]);

  // Toast notification helper
  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage(null);
    }, 3000);
  };

  // ガチャpt / クーポンpt を別々に増減するヘルパー
const addRewardPoints = (
  gachaDelta: number,
  couponDelta: number,
  reason?: string
) => {
  setUser((prev) => {
    const currentGacha = prev.gachaPoints ?? prev.points;
    const currentCoupon = prev.couponPoints ?? prev.points;
    const nextGacha = Math.max(0, currentGacha + gachaDelta);
    const nextCoupon = Math.max(0, currentCoupon + couponDelta);

    const addedTotal = Math.max(0, gachaDelta) + Math.max(0, couponDelta);
    const nextPoints = prev.points + addedTotal;
    const nextLevel = Math.floor(nextPoints / 100) + 1;

    const updated: UserProfile = {
      ...prev,
      points: nextPoints,
      gachaPoints: nextGacha,
      couponPoints: nextCoupon,
      level: Math.max(prev.level, nextLevel),
    };
    saveUserProfile(updated);
    return updated;
  });

  const notices: string[] = [];
  if (gachaDelta !== 0) {
    notices.push(`ガチャ ${gachaDelta > 0 ? `+${gachaDelta}` : gachaDelta}pt`);
  }
  if (couponDelta !== 0) {
    notices.push(`クーポン ${couponDelta > 0 ? `+${couponDelta}` : couponDelta}pt`);
  }
  const summary = notices.join(' / ');
  showToast(reason ? `${summary} 獲得！「${reason}」` : `${summary} 獲得！`);
};

// Station Check-In handler (Once per day per station)
const handleCheckIn = (): boolean => {
  // チェックインで ガチャ +25pt / クーポン +10pt を付与
  const todayStr = getTodayDateString();
    if (user.stationCheckIns?.[activeStationId] === todayStr) {
      showToast(`本日はすでに${currentStation.name}にチェックイン済みです（各駅1日1回）`);
      return false;
    }

    const yesterdayStr = getYesterdayDateString();
    let nextStreak = user.streakDays;
    if (user.lastCheckInDate === yesterdayStr) {
      nextStreak += 1;
    } else if (!user.lastCheckInDate) {
      nextStreak = Math.max(1, user.streakDays);
    } else if (user.lastCheckInDate !== todayStr) {
      nextStreak = 1;
    }
  addRewardPoints(25, 10, `${currentStation.name} にチェックイン`);
    setUser((prev) => {
      const updated: UserProfile = {
        ...prev,
        streakDays: nextStreak,
        lastCheckInDate: todayStr,
        currentStation: activeStationId,
        stationCheckIns: {
          ...(prev.stationCheckIns || {}),
          [activeStationId]: todayStr,
        },
      };
      saveUserProfile(updated);
      return updated;
    });

    // Mark check-in quest as completed if active
    setQuests((prev) => {
      const next = prev.map((q) => {
        if (q.id === 'q1' && !q.completed) {
          return { ...q, progress: 1, completed: true };
        }
        return q;
      });
      saveQuests(next);
      return next;
    });

    return true;
  };

  // Send Chat message
  const handleSendMessage = (text: string, stamp?: string) => {
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const newMsg: ChatMessage = {
      id: `c_${Date.now()}`,
      userId: user.id,
      userName: user.name,
      userAvatar: user.avatar,
      stationId: activeStationId,
      text,
      stamp,
      timestamp: timeStr,
      isCurrentUser: true,
    };

    const nextChats = [...chats, newMsg];
    setChats(nextChats);
    saveChats(activeStationId, nextChats);

    // Update quest if sending message for first time
    setQuests((prev) => {
      const next = prev.map((q) => {
        if (q.id === 'q5' && !q.completed) {
          addRewardPoints(q.rewardPoints, q.rewardPoints, 'チャットで挨拶ミッション');
          return { ...q, progress: 1, completed: true };
        }
        return q;
      });
      saveQuests(next);
      return next;
    });
  };

  // Add new Post
  const handleAddPost = (newPostData: Omit<CommunityPost, 'id' | 'likes' | 'commentsCount' | 'createdAt'>) => {
    const newPost: CommunityPost = {
      ...newPostData,
      id: `p_${Date.now()}`,
      likes: 1,
      likedByMe: true,
      commentsCount: 0,
      createdAt: 'たった今',
    };

    const nextPosts = [newPost, ...posts];
    setPosts(nextPosts);
    savePosts(nextPosts);

    addRewardPoints(50, 50, '写真・口コミ投稿');

    // Update photo quest
    setQuests((prev) => {
      const next = prev.map((q) => {
        if (q.id === 'q2' && !q.completed) {
          return { ...q, progress: 1, completed: true };
        }
        return q;
      });
      saveQuests(next);
      return next;
    });
  };

  // Like Post
  const handleLikePost = (postId: string) => {
    setPosts((prev) => {
      const next = prev.map((p) => {
        if (p.id === postId) {
          const liked = !p.likedByMe;
          return {
            ...p,
            likedByMe: liked,
            likes: liked ? p.likes + 1 : Math.max(0, p.likes - 1),
          };
        }
        return p;
      });
      savePosts(next);
      return next;
    });
  };

  // Complete Quest handler
  const handleCompleteQuest = (questId: string) => {
    setQuests((prev) => {
      const target = prev.find((q) => q.id === questId);
      if (target && !target.completed) {
        addRewardPoints(target.rewardPoints, target.rewardPoints, target.title);
      }
      const next = prev.map((q) => (q.id === questId ? { ...q, completed: true, progress: q.total } : q));
      saveQuests(next);
      return next;
    });
  };

  // Pull Gacha handler
  const handlePullGacha = (): DigitalCard | null => {
    const GACHA_COST = 100;
    const currentGachaPoints = user.gachaPoints ?? user.points;
  if (currentGachaPoints < GACHA_COST) {
    showToast('カードポイントが足りません（必要: 100pt）');
    return null;
  }
    // Deduct points
    setUser((prev) => {
     const baseGachaPoints = prev.gachaPoints ?? prev.points;
     const updated = { ...prev, gachaPoints: baseGachaPoints - GACHA_COST };
      saveUserProfile(updated);
      return updated;
    });

    // Random card with rarity weight
    const availableCards = [...cards];
    const pickedCard = availableCards[Math.floor(Math.random() * availableCards.length)];

    const now = new Date();
    const dateStr = `${now.getFullYear()}/${String(now.getMonth() + 1).padStart(2, '0')}/${String(now.getDate()).padStart(2, '0')}`;

    // If duplicate
    if (pickedCard.acquired) {
      showToast(`「${pickedCard.title}」を重複獲得！ボーナス +20pt`);
      setUser((prev) => {
        const baseGachaPoints = prev.gachaPoints ?? 0;
        const updated = { ...prev, gachaPoints: baseGachaPoints + 20 };
        saveUserProfile(updated);
        return updated;
      });
    } else {
      showToast(`NEW CARD!「${pickedCard.title}」を手に入れた！`);
    }

    // Mark as acquired in cards list
    const updatedCards = cards.map((c) =>
      c.id === pickedCard.id ? { ...c, acquired: true, acquiredAt: dateStr } : c
    );
    setCards(updatedCards);
    saveDigitalCards(updatedCards);

    return pickedCard;
  };

  // Unlock Coupon
  const handleUnlockCoupon = (couponId: string) => {
    const target = coupons.find((c) => c.id === couponId);
    if (!target) return;

    const currentCouponPoints = user.couponPoints ?? user.points;
    if (currentCouponPoints < target.costPoints) {
      showToast(`クーポンポイントが足りません（必要: ${target.costPoints}pt）`);
      return;
    }
    setUser((prev) => {
      const baseCouponPoints = prev.couponPoints ?? prev.points;
      const updated = { ...prev,couponPoints: baseCouponPoints - target.costPoints };
      saveUserProfile(updated);
      return updated;
    });

    const updatedCoupons = coupons.map((c) =>
      c.id === couponId ? { ...c, isUnlocked: true } : c
    );
    setCoupons(updatedCoupons);
    saveCoupons(updatedCoupons);

    showToast(`クーポン「${target.title}」を交換しました！`);
  };

  // Use Coupon
  const handleUseCoupon = (couponId: string) => {
    const updatedCoupons = coupons.map((c) =>
      c.id === couponId ? { ...c, isUsed: true, usedAt: new Date().toLocaleTimeString() } : c
    );
    setCoupons(updatedCoupons);
    saveCoupons(updatedCoupons);
    showToast('クーポンを利用済みにしました！ご利用ありがとうございました。');
  };

  // Reset demo data
  const handleResetData = () => {
    localStorage.clear();
    setUser(INITIAL_USER);
    setPosts(INITIAL_POSTS);
    setQuests(INITIAL_QUESTS);
    setCards(DIGITAL_CARDS);
    setCoupons(COUPONS);
    setActiveStationId('aburatsu');
    setChats(loadChats('aburatsu'));
    showToast('デモデータを初期状態にリセットしました');
  };

  const currentStation = STATIONS.find((s) => s.id === activeStationId) || STATIONS[0];
  const unclaimedQuestsCount = quests.filter((q) => !q.completed).length;

  return (
    <div className="min-h-screen bg-amber-50/30 text-slate-800 flex flex-col antialiased">
      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed top-14 left-1/2 -translate-x-1/2 sm:left-auto sm:right-4 sm:translate-x-0 z-50 bg-slate-900/95 text-white px-4 py-2.5 rounded-2xl shadow-xl border border-amber-400/40 text-xs font-bold flex items-center space-x-2 animate-in slide-in-from-top-3 max-w-[90%] sm:max-w-md">
          <Sparkles className="w-4 h-4 text-amber-400 animate-spin shrink-0" />
          <span className="truncate">{toastMessage}</span>
        </div>
      )}

      {/* Header */}
      <Header
        user={user}
        activeStation={currentStation}
        onOpenProfileModal={() => setIsProfileModalOpen(true)}
        onOpenHelpModal={() => setIsHelpModalOpen(true)}
      />

      {/* Navigation (Mobile Bottom Bar + Desktop Top Bar) */}
      <Navigation
        activeTab={activeTab}
        onTabChange={setActiveTab}
        unclaimedQuestsCount={unclaimedQuestsCount}
        onOpenHelpModal={() => setIsHelpModalOpen(true)}
        onOpenProfileModal={() => setIsProfileModalOpen(true)}
      />

      {/* Main Content Area */}
      <main className="flex-1 max-w-md sm:max-w-2xl md:max-w-5xl w-full mx-auto px-3 sm:px-4 pt-3 sm:pt-5 pb-24 md:pb-12">
        {activeTab === 'hub' && (
          <StationWaitHub
            activeStation={currentStation}
            onSelectStation={setActiveStationId}
            user={user}
            onCheckIn={handleCheckIn}
            messages={chats}
            onSendMessage={handleSendMessage}
            onNavigateToTab={setActiveTab}
            onOpenHelp={() => setIsHelpModalOpen(true)}
          />
        )}

        {activeTab === 'timeline' && (
          <TimelineView
            posts={posts}
            onAddPost={handleAddPost}
            onLikePost={handleLikePost}
            user={user}
          />
        )}

        {activeTab === 'quests' && (
          <QuestQuizView
            quests={quests}
            onCompleteQuest={handleCompleteQuest}
            user={user}
            onAddPoints={(pts) => addPoints(pts, '日南クイズ全問正解')}
          />
        )}

        {activeTab === 'cards' && (
          <CardGachaView
            cards={cards}
            user={user}
            onPullGacha={handlePullGacha}
          />
        )}

        {activeTab === 'coupons' && (
          <CouponShopView
            coupons={coupons}
            user={user}
            onUnlockCoupon={handleUnlockCoupon}
            onUseCoupon={handleUseCoupon}
          />
        )}

        {activeTab === 'rankings' && (
          <LeaderboardView user={user} />
        )}
      </main>

      {/* Desktop Floating Help Button (On mobile, Help is integrated into Header and Bottom Menu) */}
      <button
        id="floating-help-btn"
        onClick={() => setIsHelpModalOpen(true)}
        className="hidden md:flex fixed bottom-6 right-6 z-40 bg-orange-600 hover:bg-orange-700 active:scale-95 text-white px-3.5 py-2.5 rounded-full shadow-lg hover:shadow-orange-600/30 transition-all items-center space-x-1.5 font-bold text-xs cursor-pointer border-2 border-white"
        title="使い方・ヘルプガイド"
        aria-label="使い方・ヘルプガイドを開く"
      >
        <HelpCircle className="w-4 h-4 text-white" />
        <span>使い方・ヘルプ</span>
      </button>

      {/* Footer */}
      <footer className="hidden md:block border-t border-amber-100/80 bg-white/60 py-6 mt-8">
        <div className="max-w-5xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-3">
          <div className="flex items-center space-x-2">
            <span className="font-extrabold text-slate-800">にちなん駅まち広場</span>
            <span>•</span>
            <span>日南市×JR日南線 まち活＆ご褒美コミュニティ</span>
          </div>
          <div className="flex items-center space-x-4">
            <button
              id="footer-help-btn"
              onClick={() => setIsHelpModalOpen(true)}
              className="hover:text-orange-600 font-semibold cursor-pointer flex items-center space-x-1"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>使い方・ヘルプ</span>
            </button>
            <button
              onClick={() => setIsProfileModalOpen(true)}
              className="hover:text-orange-600 font-semibold cursor-pointer"
            >
              プロフィール設定
            </button>
            <button
              onClick={handleResetData}
              className="hover:text-red-600 cursor-pointer"
            >
              データリセット
            </button>
          </div>
        </div>
      </footer>

      {/* User Profile Modal */}
      {isProfileModalOpen && (
        <ProfileModal
          user={user}
          onUpdateUser={(updated) => {
            setUser((prev) => {
              const next = { ...prev, ...updated };
              saveUserProfile(next);
              return next;
            });
            showToast('プロフィールを更新しました');
          }}
          onClose={() => setIsProfileModalOpen(false)}
          onResetData={handleResetData}
        />
      )}

      {/* Help & Guide Modal */}
      <HelpModal
        isOpen={isHelpModalOpen}
        onClose={() => setIsHelpModalOpen(false)}
        onNavigateToTab={(tab) => setActiveTab(tab)}
      />
    </div>
  );
}
