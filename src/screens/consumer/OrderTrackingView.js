// Consumer Orders & Activity Screen with Food-First Visuals & SUT Canteen Design System
import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  TouchableOpacity,
  Alert,
  Image,
  Modal,
} from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { COLORS } from '../../constants/colors';
import { TYPOGRAPHY } from '../../constants/typography';
import DigitalPassModal from '../../components/DigitalPassModal';
import Icon from '../../components/common/Icon';
import { getFoodImageFallback, getStallImageFallback } from '../../utils/imageUtils';

/**
 * Image thumbnail with error fallback handling
 */
function OrderStallThumbnail({ uri, fallbackUri, isGrabAndGo, size = 68 }) {
  const [currentUri, setCurrentUri] = useState(uri);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setCurrentUri(uri);
    setHasError(false);
  }, [uri]);

  return (
    <View style={[styles.thumbnailWrapper, { width: size, height: size }]}>
      <Image
        source={{ uri: hasError ? fallbackUri : currentUri }}
        onError={() => {
          if (!hasError) {
            setHasError(true);
            setCurrentUri(fallbackUri);
          }
        }}
        style={[styles.thumbnailImage, { width: size, height: size }]}
        resizeMode="cover"
      />
      {isGrabAndGo && (
        <View style={styles.grabBadgeOverlay}>
          <Icon name="zap" size={9} color="#FFFFFF" variant="filled" />
        </View>
      )}
    </View>
  );
}

export default function OrderTrackingView({
  orders = [],
  currentUser = null,
  rewardsPoints = 0,
  walletBalance = 0,
  stalls = [],
  canteens = [],
  onNavigateHome,
  onSelectStall,
  onCompletePickup,
  onReleaseOrderNow,
}) {
  const [selectedPassOrder, setSelectedPassOrder] = useState(null);
  const [showRewardsModal, setShowRewardsModal] = useState(false);
  const [activeFilter, setActiveFilter] = useState('all'); // 'all' | 'active' | 'completed'
  const [ratings, setRatings] = useState({}); // { [orderId]: number }
  const [inlineToast, setInlineToast] = useState('');

  const userKey = (currentUser?.email || currentUser?.id || 'guest')
    .toLowerCase()
    .replace(/[^a-z0-9_.-]/g, '_');
  const ratingsStorageKey = `@sut_order_ratings_${userKey}`;

  useEffect(() => {
    let active = true;
    AsyncStorage.getItem(ratingsStorageKey)
      .then((raw) => {
        if (!active || !raw) return;
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed === 'object') {
          setRatings(parsed);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [ratingsStorageKey]);

  const showQuickToast = (msg) => {
    setInlineToast(msg);
    setTimeout(() => {
      setInlineToast((curr) => (curr === msg ? '' : curr));
    }, 3000);
  };

  // Separate active in-progress orders from completed past orders
  const activeOrders = orders.filter(
    (o) => o.status !== 'COMPLETED' && o.status !== 'CANCELLED'
  );
  const completedOrders = orders.filter((o) => o.status === 'COMPLETED');

  // Format date helper in Thai (เช่น 10 ก.ย. 2026, 21:14 น.)
  const formatDateThai = (isoDate) => {
    if (!isoDate) return 'วันนี้';
    try {
      const d = new Date(isoDate);
      const months = [
        'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
        'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.',
      ];
      const day = d.getDate();
      const month = months[d.getMonth()];
      const year = d.getFullYear();
      const hours = String(d.getHours()).padStart(2, '0');
      const mins = String(d.getMinutes()).padStart(2, '0');
      return `${day} ${month} ${year}, ${hours}:${mins} น.`;
    } catch (e) {
      return 'วันนี้';
    }
  };

  // Normalize Thai canteen name consistently across legacy and live orders
  const getThaiCanteenName = (order) => {
    if (canteens && canteens.length > 0) {
      const matched = canteens.find(
        (c) =>
          (order.canteenId && c.id === order.canteenId) ||
          (order.canteenName && (c.name === order.canteenName || c.thaiName === order.canteenName))
      );
      if (matched?.thaiName) return matched.thaiName;
    }
    const raw = order.canteenName || '';
    if (raw === 'Kasalong Canteen') return 'โรงอาหารกาสะลองคำ';
    if (raw === 'Prao Saed Thong Canteen') return 'โรงอาหารพราวแสดทอง';
    if (raw === 'Krua Than Thao Canteen') return 'โรงอาหารครัวท่านท้าว';
    if (raw === 'Don Tawan Canteen') return 'โรงอาหารดอนตะวัน';
    if (raw === 'Den Thong Kwao Canteen') return 'โรงอาหารเด่นทองกวาว';
    return raw || 'โรงอาหาร มทส.';
  };

  // Resolve Food-First image for an order (prioritize dish photo over stall graphic)
  const getOrderImage = (order) => {
    if (order.items?.[0]?.imageUrl || order.items?.[0]?.image) {
      return order.items[0].imageUrl || order.items[0].image;
    }

    const firstFood = order.items?.[0]?.name || '';

    // Match stall & menu photo in live stalls array
    if (stalls && stalls.length > 0) {
      const matchedStall = stalls.find(
        (s) =>
          (order.stallId && s.id === order.stallId) ||
          (order.stallName &&
            (s.thaiName === order.stallName ||
              s.name === order.stallName ||
              order.stallName.includes(s.thaiName) ||
              (s.thaiName && s.thaiName.includes(order.stallName))))
      );

      if (matchedStall && firstFood) {
        const matchedMenu = (matchedStall.menus || []).find(
          (m) =>
            m.thaiName === firstFood ||
            m.name === firstFood ||
            (m.name && firstFood.includes(m.name))
        );
        if (matchedMenu?.imageUrl || matchedMenu?.image) {
          return matchedMenu.imageUrl || matchedMenu.image;
        }
      }

      if (firstFood) {
        return getFoodImageFallback(firstFood);
      }
      if (matchedStall?.imageUrl) {
        return matchedStall.imageUrl;
      }
    }

    if (firstFood) {
      return getFoodImageFallback(firstFood);
    }

    if (order.stallImage || order.stallImageUrl) {
      return order.stallImage || order.stallImageUrl;
    }

    if (order.stallName) {
      return getStallImageFallback(order.stallName);
    }

    return 'https://images.unsplash.com/photo-1546069901-ba9599a7e63c?auto=format&fit=crop&w=600&q=80';
  };

  // Clean stall name for display (strip unnecessary prefixes)
  const getCleanStallName = (rawName) => {
    if (!rawName) return 'ร้านอาหาร มทส.';
    return rawName.replace(/^หน้าร้าน\s*/, '').trim() || rawName;
  };

  // Summarize items for list display
  const getItemsSummary = (items) => {
    if (!items || items.length === 0) return 'รายการอาหาร มทส.';
    return items
      .map((it) => `${it.name || 'อาหาร'}${it.qty > 1 ? ` x${it.qty}` : ''}`)
      .join(', ');
  };

  // Handle reorder click
  const handleReorder = (order) => {
    if (onSelectStall && stalls && stalls.length > 0) {
      const matched = stalls.find(
        (s) =>
          (order.stallId && s.id === order.stallId) ||
          (order.stallName && (
            s.thaiName === order.stallName ||
            s.name === order.stallName ||
            order.stallName.includes(s.thaiName) ||
            (s.thaiName && s.thaiName.includes(order.stallName))
          ))
      );

      if (matched) {
        if (matched.isOpen === false) {
          Alert.alert(
            'ร้านปิดชั่วคราว',
            `ร้าน "${matched.thaiName || matched.name}" ปิดให้บริการอยู่ในขณะนี้`
          );
          return;
        }
        onSelectStall(matched);
        return;
      }
    }

    if (onNavigateHome) {
      onNavigateHome();
    }
  };

  // Handle rating tap (persisted per user + cross-platform feedback)
  const handleRateOrder = (order, starIndex) => {
    setRatings((prev) => {
      const updated = { ...prev, [order.id]: starIndex };
      AsyncStorage.setItem(ratingsStorageKey, JSON.stringify(updated)).catch(() => {});
      return updated;
    });
    showQuickToast(
      `ขอบคุณ! ให้คะแนนร้าน ${getCleanStallName(order.stallName)} ${starIndex} ดาวแล้ว`
    );
  };

  const getStatusDisplay = (order) => {
    switch (order.status) {
      case 'HOLDING_IN_CLOUD':
        return {
          title: 'หน่วงเวลาบนคลาวด์',
          desc: `อีก ${order.holdSecondsRemaining || 0} วินาที ระบบจะปล่อยออเดอร์เข้าจอแม่ค้า`,
          color: '#EA580C',
          badgeBg: '#FFF7ED',
          stepIndex: 1,
        };
      case 'RELEASED_TO_KDS':
        return {
          title: 'ส่งเข้าจอแม่ค้าแล้ว',
          desc: 'ออเดอร์ปรากฏบนหน้าจอแท็บเล็ตหน้าเตา รอแม่ค้ากดเริ่มปรุง',
          color: '#D97706',
          badgeBg: '#FEF3C7',
          stepIndex: 2,
        };
      case 'COOKING':
        return {
          title: 'แม่ค้ากำลังปรุงอาหาร',
          desc: 'กำลังปรุงอาหารสดใหม่ตามตัวเลือกพิเศษของคุณ',
          color: COLORS.primary,
          badgeBg: COLORS.primaryLight,
          stepIndex: 3,
        };
      case 'READY':
      case 'READY_FOR_PICKUP':
        return {
          title: 'อาหารเสร็จแล้ว พร้อมรับ!',
          desc: 'เดินไปรับอาหารที่จุดรับได้เลยทันที ไม่ต้องรอคิว',
          color: COLORS.green,
          badgeBg: '#ECFDF5',
          stepIndex: 4,
        };
      default:
        return {
          title: 'รับอาหารเรียบร้อยแล้ว',
          desc: 'ขอบคุณที่ใช้บริการ SUT Canteen Express',
          color: '#64748B',
          badgeBg: '#F1F5F9',
          stepIndex: 5,
        };
    }
  };

  return (
    <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
      {/* 1. Header with Consistent Title & Interactive Points Pill */}
      <View style={styles.topHeader}>
        <View>
          <Text style={styles.headerTitle}>คำสั่งซื้อ</Text>
          <Text style={styles.headerSubtitle}>ติดตามคิวและประวัติการสั่งอาหาร</Text>
        </View>

        <TouchableOpacity
          style={styles.pointsHeaderPill}
          onPress={() => setShowRewardsModal(true)}
          activeOpacity={0.8}
        >
          <Icon name="gift" size={14} color={COLORS.primary} strokeWidth={2.2} />
          <Text style={styles.pointsHeaderText}>{rewardsPoints} แต้ม</Text>
          <Icon name="chevron-right" size={12} color={COLORS.primary} strokeWidth={2.4} />
        </TouchableOpacity>
      </View>

      {/* Filter Segment Tabs */}
      <View style={styles.filterBar}>
        <TouchableOpacity
          style={[styles.filterChip, activeFilter === 'all' && styles.filterChipActive]}
          onPress={() => setActiveFilter('all')}
          activeOpacity={0.75}
        >
          <Text
            style={[
              styles.filterChipText,
              activeFilter === 'all' && styles.filterChipTextActive,
            ]}
          >
            ทั้งหมด ({orders.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterChip, activeFilter === 'active' && styles.filterChipActive]}
          onPress={() => setActiveFilter('active')}
          activeOpacity={0.75}
        >
          <Text
            style={[
              styles.filterChipText,
              activeFilter === 'active' && styles.filterChipTextActive,
            ]}
          >
            กำลังทำ ({activeOrders.length})
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.filterChip, activeFilter === 'completed' && styles.filterChipActive]}
          onPress={() => setActiveFilter('completed')}
          activeOpacity={0.75}
        >
          <Text
            style={[
              styles.filterChipText,
              activeFilter === 'completed' && styles.filterChipTextActive,
            ]}
          >
            สำเร็จแล้ว ({completedOrders.length})
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.content}>
        {/* Inline Toast Banner (Cross-platform confirmation) */}
        {inlineToast ? (
          <View style={styles.toastNotice}>
            <Icon name="check" size={14} color="#059669" strokeWidth={2.6} />
            <Text style={styles.toastNoticeText}>{inlineToast}</Text>
          </View>
        ) : null}

        {/* 2. Slim SUT Rewards Banner (Compact so orders appear right away) */}
        <TouchableOpacity
          style={styles.rewardsBanner}
          onPress={() => setShowRewardsModal(true)}
          activeOpacity={0.85}
        >
          <View style={styles.giftIconCircle}>
            <Icon name="gift" size={18} color={COLORS.primary} strokeWidth={2.2} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.rewardsTitle}>
              คุณมี {rewardsPoints.toLocaleString()} SUT Points
            </Text>
            <Text style={styles.rewardsSub} numberOfLines={1}>
              สะสมแต้มแลกส่วนลดค่าอาหารและท็อปปิ้งฟรี
            </Text>
          </View>
          <View style={styles.redeemPillCta}>
            <Text style={styles.redeemPillCtaText}>แลกสิทธิ์</Text>
            <Icon name="chevron-right" size={12} color="#FFFFFF" strokeWidth={2.6} />
          </View>
        </TouchableOpacity>

        {/* 3. Live Active Orders */}
        {(activeFilter === 'all' || activeFilter === 'active') && activeOrders.length > 0 && (
          <View style={styles.activeSection}>
            <Text style={styles.sectionTitle}>กำลังดำเนินการ ({activeOrders.length})</Text>
            {activeOrders.map((order) => {
              const statusInfo = getStatusDisplay(order);
              const isFinished = order.status === 'READY' || order.status === 'READY_FOR_PICKUP';
              const stallImg = getOrderImage(order);
              const cleanTitle = getCleanStallName(order.stallName);
              const thaiCanteen = getThaiCanteenName(order);
              const itemsSummary = getItemsSummary(order.items);

              return (
                <View key={order.id} style={styles.activeOrderCard}>
                  {/* Order Top Bar with Food Thumbnail & Queue */}
                  <View style={styles.orderTopBar}>
                    <View style={styles.activeHeaderLeft}>
                      <OrderStallThumbnail
                        uri={stallImg}
                        fallbackUri={getFoodImageFallback(itemsSummary)}
                        isGrabAndGo={order.type === 'GRAB_AND_GO'}
                        size={56}
                      />
                      <View style={{ marginLeft: 12, flex: 1 }}>
                        <Text style={styles.activeQueueNum}>คิว #{order.orderNumber}</Text>
                        <Text style={styles.activeShopName} numberOfLines={1}>
                          {cleanTitle}
                        </Text>
                        <Text style={styles.activeCanteenName} numberOfLines={1}>
                          {thaiCanteen}
                        </Text>
                      </View>
                    </View>

                    <View style={[styles.statusBadge, { backgroundColor: statusInfo.badgeBg }]}>
                      <Text style={[styles.statusBadgeText, { color: statusInfo.color }]}>
                        {statusInfo.title}
                      </Text>
                    </View>
                  </View>

                  {/* Progress Stepper with Track Lines */}
                  <View style={styles.stepsRow}>
                    {[
                      { num: 1, label: 'จองคิว' },
                      { num: 2, label: 'เข้าครัว' },
                      { num: 3, label: 'กำลังปรุง' },
                      { num: 4, label: 'พร้อมรับ' },
                    ].map((step, idx, arr) => {
                      const isStepDone = statusInfo.stepIndex >= step.num;
                      const isNextDone = statusInfo.stepIndex >= step.num + 1;
                      return (
                        <React.Fragment key={step.num}>
                          <View style={styles.stepItem}>
                            <View
                              style={[
                                styles.stepDot,
                                isStepDone ? styles.stepDotDone : styles.stepDotInactive,
                              ]}
                            >
                              {isStepDone && <Icon name="check" size={11} color="#FFFFFF" strokeWidth={3} />}
                            </View>
                            <Text
                              style={[
                                styles.stepLabelText,
                                isStepDone && styles.stepLabelTextDone,
                              ]}
                            >
                              {step.label}
                            </Text>
                          </View>
                          {idx < arr.length - 1 && (
                            <View
                              style={[
                                styles.stepTrackLine,
                                isNextDone && styles.stepTrackLineDone,
                              ]}
                            />
                          )}
                        </React.Fragment>
                      );
                    })}
                  </View>

                  {/* Shop and Items List */}
                  <View style={styles.shopInfoBox}>
                    {order.items?.map((it, idx) => (
                      <View key={idx} style={{ marginTop: 4 }}>
                        <View style={styles.activeItemRow}>
                          <Text style={styles.activeItemName}>
                            {it.name || 'รายการอาหาร'} x{it.qty || 1}
                          </Text>
                          <Text style={styles.activePriceText}>฿{it.price || order.totalAmount}</Text>
                        </View>
                        {it.options && it.options.length > 0 && (
                          <Text style={styles.activeItemOptionsText}>
                            ตัวเลือก: {it.options.join(', ')}
                          </Text>
                        )}
                      </View>
                    ))}

                    {!!order.specialNotes && (
                      <View style={styles.activeSpecialNotesBox}>
                        <Text style={styles.activeSpecialNotesText}>
                          โน้ตคำขอพิเศษ: {order.specialNotes}
                        </Text>
                      </View>
                    )}
                  </View>

                  {/* Fast-Track Button (If Holding in Cloud) */}
                  {order.status === 'HOLDING_IN_CLOUD' && (
                    <TouchableOpacity
                      style={styles.fastTrackBtn}
                      onPress={() => onReleaseOrderNow && onReleaseOrderNow(order.id)}
                      activeOpacity={0.85}
                    >
                      <Icon name="zap" size={15} color="#FFFFFF" variant="filled" style={{ marginRight: 6 }} />
                      <Text style={styles.fastTrackBtnText}>
                        เร่งส่งเข้าครัวทันที
                      </Text>
                    </TouchableOpacity>
                  )}

                  {/* Action Pass Button */}
                  <TouchableOpacity
                    style={[styles.passBtn, isFinished && styles.passBtnGreen]}
                    onPress={() => setSelectedPassOrder(order)}
                    activeOpacity={0.85}
                  >
                    <Icon name="qr-code" size={15} color="#FFFFFF" strokeWidth={2} style={{ marginRight: 6 }} />
                    <Text style={styles.passBtnText}>
                      {isFinished ? 'เปิดบัตรรับอาหาร / PIN' : 'ดูบัตรคิว SUT Pass'}
                    </Text>
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        )}

        {/* Empty state when user taps Active filter and there are 0 active orders */}
        {orders.length > 0 && activeFilter === 'active' && activeOrders.length === 0 && (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconCircle}>
              <Icon name="clock" size={32} color={COLORS.primary} strokeWidth={2} />
            </View>
            <Text style={styles.emptyTitle}>ไม่มีคำสั่งซื้อที่กำลังดำเนินการ</Text>
            <Text style={styles.emptySubtitle}>
              ออเดอร์ที่อยู่ระหว่างรอคิวหรือกำลังปรุงจะปรากฏที่นี่แบบเรียลไทม์
            </Text>
            <TouchableOpacity
              style={styles.startOrderBtn}
              onPress={onNavigateHome}
              activeOpacity={0.85}
            >
              <Text style={styles.startOrderBtnText}>สั่งอาหารเลย</Text>
            </TouchableOpacity>
          </View>
        )}

        {/* 4. Section Title: Recent / History */}
        {(activeFilter === 'all' || activeFilter === 'completed') && orders.length > 0 && (
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>
              {activeFilter === 'completed' ? 'ประวัติคำสั่งซื้อ' : 'ล่าสุด'}
            </Text>
            {completedOrders.length > 0 && (
              <Text style={styles.sectionCounterText}>
                {completedOrders.length} รายการ
              </Text>
            )}
          </View>
        )}

        {/* 5. Empty State (No orders at all) */}
        {orders.length === 0 ? (
          <View style={styles.emptyContainer}>
            <View style={styles.emptyIconCircle}>
              <Icon name="orders" size={36} color={COLORS.primary} strokeWidth={2} />
            </View>
            <Text style={styles.emptyTitle}>ยังไม่มีรายการคำสั่งซื้อ</Text>
            <Text style={styles.emptySubtitle}>
              เมื่อคุณสั่งอาหารล่วงหน้า หรือซื้อเมนูพร้อมหยิบ รายการจะแสดงที่นี่
            </Text>
            <TouchableOpacity
              style={styles.startOrderBtn}
              onPress={onNavigateHome}
              activeOpacity={0.85}
            >
              <Text style={styles.startOrderBtnText}>ค้นหาอาหารและสั่งเลย</Text>
            </TouchableOpacity>
          </View>
        ) : (
          /* 6. Food-First Completed Orders List */
          <View style={styles.recentCardsContainer}>
            {(activeFilter === 'all' || activeFilter === 'completed') &&
              completedOrders.length === 0 && (
                <View style={styles.emptyContainer}>
                  <View style={styles.emptyIconCircle}>
                    <Icon name="orders" size={32} color={COLORS.primary} strokeWidth={2} />
                  </View>
                  <Text style={styles.emptyTitle}>ยังไม่มีคำสั่งซื้อที่เสร็จสิ้น</Text>
                  <Text style={styles.emptySubtitle}>
                    คำสั่งซื้อที่รับอาหารเรียบร้อยแล้วจะถูกบันทึกเป็นประวัติไว้ที่นี่
                  </Text>
                </View>
              )}

            {(activeFilter === 'all' || activeFilter === 'completed') &&
              completedOrders.map((order) => {
                const foodImg = getOrderImage(order);
                const cleanTitle = getCleanStallName(order.stallName);
                const thaiCanteen = getThaiCanteenName(order);
                const itemsSummary = getItemsSummary(order.items);
                const userRating = ratings[order.id] || 0;

                return (
                  <View key={order.id} style={styles.orderCard}>
                    {/* Top Row: Food-First Photo + Dish & Stall Info + Price */}
                    <View style={styles.orderCardTopRow}>
                      <OrderStallThumbnail
                        uri={foodImg}
                        fallbackUri={getFoodImageFallback(itemsSummary)}
                        isGrabAndGo={order.type === 'GRAB_AND_GO'}
                        size={68}
                      />

                      <View style={styles.orderCardCenterCol}>
                        <Text style={styles.dishTitleText} numberOfLines={1}>
                          {itemsSummary}
                        </Text>

                        <View style={styles.locationRow}>
                          <Icon name="store" size={11} color={COLORS.primary} strokeWidth={2} style={{ marginRight: 4 }} />
                          <Text style={styles.canteenSubText} numberOfLines={1}>
                            {cleanTitle}
                            {thaiCanteen ? ` • ${thaiCanteen}` : ''}
                          </Text>
                        </View>

                        <Text style={styles.orderDateText}>
                          {formatDateThai(order.createdAt)}
                        </Text>
                      </View>

                      <View style={styles.orderCardRightCol}>
                        <Text style={styles.orderPriceText}>฿{order.totalAmount}</Text>
                        <View style={styles.completedTag}>
                          <Icon name="check" size={10} color={COLORS.green} strokeWidth={2.6} style={{ marginRight: 3 }} />
                          <Text style={styles.completedTagText}>สำเร็จ</Text>
                        </View>
                      </View>
                    </View>

                    {/* Divider */}
                    <View style={styles.orderCardDivider} />

                    {/* Bottom Row: Rating + Reorder Button */}
                    <View style={styles.orderCardBottomRow}>
                      <View style={styles.ratingSection}>
                        {userRating > 0 ? (
                          <View style={styles.ratedBox}>
                            <View style={styles.starsRow}>
                              {[1, 2, 3, 4, 5].map((s) => (
                                <TouchableOpacity
                                  key={s}
                                  onPress={() => handleRateOrder(order, s)}
                                  hitSlop={{ top: 8, bottom: 8, left: 3, right: 3 }}
                                  activeOpacity={0.7}
                                >
                                  <Icon
                                    name="star"
                                    size={15}
                                    color={s <= userRating ? '#F59E0B' : '#E2E8F0'}
                                    variant={s <= userRating ? 'filled' : 'outline'}
                                    strokeWidth={1.6}
                                    style={{ marginRight: 3 }}
                                  />
                                </TouchableOpacity>
                              ))}
                            </View>
                            <Text style={styles.ratedScoreText}>({userRating}.0)</Text>
                          </View>
                        ) : (
                          <View style={styles.unratedBox}>
                            <Text style={styles.ratePromptText}>ให้คะแนน:</Text>
                            <View style={styles.starsRow}>
                              {[1, 2, 3, 4, 5].map((star) => (
                                <TouchableOpacity
                                  key={star}
                                  onPress={() => handleRateOrder(order, star)}
                                  hitSlop={{ top: 8, bottom: 8, left: 3, right: 3 }}
                                  activeOpacity={0.7}
                                >
                                  <Icon
                                    name="star"
                                    size={15}
                                    color="#CBD5E1"
                                    strokeWidth={1.6}
                                    style={{ marginRight: 4 }}
                                  />
                                </TouchableOpacity>
                              ))}
                            </View>
                          </View>
                        )}
                      </View>

                      <TouchableOpacity
                        style={styles.reorderPillBtn}
                        onPress={() => handleReorder(order)}
                        activeOpacity={0.8}
                      >
                        <Icon
                          name="refresh"
                          size={12}
                          color={COLORS.primary}
                          strokeWidth={2.2}
                          style={{ marginRight: 5 }}
                        />
                        <Text style={styles.reorderPillText}>สั่งซื้ออีกครั้ง</Text>
                      </TouchableOpacity>
                    </View>
                  </View>
                );
              })}

            {/* Wallet balance summary card */}
            {(activeFilter === 'all' || activeFilter === 'completed') && walletBalance > 0 && (
              <View style={styles.walletCard}>
                <View style={styles.walletIconCircle}>
                  <Icon name="wallet" size={18} color={COLORS.primary} strokeWidth={2} />
                </View>
                <View style={styles.orderCardCenterCol}>
                  <Text style={styles.dishTitleText}>ยอดเงินใน SUT Wallet</Text>
                  <Text style={styles.orderDateText}>พร้อมใช้ชำระค่าอาหารทุกโรงอาหาร มทส.</Text>
                </View>
                <View style={styles.orderCardRightCol}>
                  <Text style={styles.walletPriceOrange}>฿{walletBalance.toLocaleString()}</Text>
                </View>
              </View>
            )}
          </View>
        )}
      </View>

      <View style={{ height: 100 }} />

      {/* SUT Points Modal */}
      <Modal
        visible={showRewardsModal}
        transparent
        animationType="fade"
        onRequestClose={() => setShowRewardsModal(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.rewardsModalCard}>
            <View style={styles.modalHeader}>
              <View style={styles.modalHeaderTitleRow}>
                <Icon name="gift" size={20} color={COLORS.primary} strokeWidth={2} style={{ marginRight: 8 }} />
                <Text style={styles.modalTitle}>SUT Points Rewards</Text>
              </View>
              <TouchableOpacity
                onPress={() => setShowRewardsModal(false)}
                style={styles.modalCloseBtn}
              >
                <Icon name="close" size={18} color={COLORS.textSecondary} strokeWidth={2} />
              </TouchableOpacity>
            </View>

            <View style={styles.modalPointsBadge}>
              <Text style={styles.modalPointsLabel}>คะแนนสะสมปัจจุบันของคุณ</Text>
              <Text style={styles.modalPointsNumber}>{rewardsPoints} แต้ม</Text>
            </View>

            <Text style={styles.modalSectionTitle}>สิทธิพิเศษที่สามารถแลกได้</Text>

            <View style={styles.rewardsList}>
              {[
                { title: 'ส่วนลดค่าอาหาร ฿10', pts: 100, desc: 'ใช้ได้กับทุกร้านค้าในโรงอาหาร มทส.' },
                { title: 'ส่วนลดค่าอาหาร ฿20', pts: 200, desc: 'สำหรับออเดอร์ขั้นต่ำ ฿60 ขึ้นไป' },
                { title: 'ฟรีท็อปปิ้งไข่ดาว 1 ฟอง', pts: 50, desc: 'ใช้แลกไข่ดาวสุก/ไม่สุกได้ทุกร้าน' },
                { title: 'ฟรีน้ำดื่ม มทส. 1 ขวด', pts: 40, desc: 'รับน้ำดื่มเย็นสดชื่นได้ที่จุดบริการ' },
              ].map((r, i) => {
                const canRedeem = rewardsPoints >= r.pts;
                return (
                  <View key={i} style={styles.rewardItemRow}>
                    <View style={{ flex: 1 }}>
                      <Text style={styles.rewardItemTitle}>{r.title}</Text>
                      <Text style={styles.rewardItemDesc}>{r.desc}</Text>
                    </View>
                    <TouchableOpacity
                      style={[
                        styles.redeemActionBtn,
                        !canRedeem && styles.redeemActionBtnDisabled,
                      ]}
                      onPress={() => {
                        if (canRedeem) {
                          setShowRewardsModal(false);
                          showQuickToast(`แลก "${r.title}" ด้วย ${r.pts} แต้มเรียบร้อยแล้ว`);
                        } else {
                          setShowRewardsModal(false);
                          showQuickToast(`คะแนนสะสมยังไม่เพียงพอ (ต้องใช้ ${r.pts} แต้ม)`);
                        }
                      }}
                      activeOpacity={0.8}
                    >
                      <Text
                        style={[
                          styles.redeemActionBtnText,
                          !canRedeem && styles.redeemActionBtnTextDisabled,
                        ]}
                      >
                        {r.pts} แต้ม
                      </Text>
                    </TouchableOpacity>
                  </View>
                );
              })}
            </View>

            <TouchableOpacity
              style={styles.modalDoneBtn}
              onPress={() => setShowRewardsModal(false)}
              activeOpacity={0.85}
            >
              <Text style={styles.modalDoneBtnText}>ตกลง</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* Digital Pass / QR Modal */}
      {selectedPassOrder && (
        <DigitalPassModal
          visible={!!selectedPassOrder}
          order={selectedPassOrder}
          onClose={() => setSelectedPassOrder(null)}
          onPickupComplete={(orderId) => {
            if (typeof onCompletePickup === 'function') {
              onCompletePickup(orderId);
            }
            setSelectedPassOrder(null);
          }}
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  topHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
    backgroundColor: '#FFFFFF',
  },
  headerTitle: {
    ...TYPOGRAPHY.black,
    fontSize: 22,
    color: '#0F172A',
    letterSpacing: -0.3,
  },
  headerSubtitle: {
    ...TYPOGRAPHY.regular,
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
  },
  pointsHeaderPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#FFF7ED',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#FED7AA',
  },
  pointsHeaderText: {
    ...TYPOGRAPHY.bold,
    fontSize: 12.5,
    color: '#C2410C',
  },
  filterBar: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingTop: 4,
    paddingBottom: 12,
    backgroundColor: '#FFFFFF',
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    gap: 8,
  },
  filterChip: {
    paddingHorizontal: 13,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: '#F1F5F9',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  filterChipActive: {
    backgroundColor: COLORS.primary,
    borderColor: COLORS.primary,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
  },
  filterChipText: {
    ...TYPOGRAPHY.medium,
    fontSize: 12.5,
    color: COLORS.textSecondary,
  },
  filterChipTextActive: {
    ...TYPOGRAPHY.bold,
    color: '#FFFFFF',
  },
  content: {
    padding: 16,
  },
  toastNotice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#ECFDF5',
    borderWidth: 1,
    borderColor: '#A7F3D0',
    borderRadius: 12,
    paddingVertical: 9,
    paddingHorizontal: 12,
    marginBottom: 12,
  },
  toastNoticeText: {
    ...TYPOGRAPHY.bold,
    fontSize: 12,
    color: '#065F46',
    flex: 1,
  },
  // Compact Slim Rewards Banner
  rewardsBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 11,
    backgroundColor: '#FFF7ED',
    borderRadius: 16,
    paddingVertical: 11,
    paddingHorizontal: 13,
    borderWidth: 1,
    borderColor: '#FED7AA',
    marginBottom: 18,
  },
  giftIconCircle: {
    width: 36,
    height: 36,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: '#FDBA74',
  },
  rewardsTitle: {
    ...TYPOGRAPHY.bold,
    fontSize: 13.5,
    color: '#0F172A',
  },
  rewardsSub: {
    ...TYPOGRAPHY.regular,
    fontSize: 11,
    color: '#64748B',
    marginTop: 1,
  },
  redeemPillCta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    backgroundColor: COLORS.primary,
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 10,
  },
  redeemPillCtaText: {
    ...TYPOGRAPHY.bold,
    fontSize: 11.5,
    color: '#FFFFFF',
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  sectionTitle: {
    ...TYPOGRAPHY.black,
    fontSize: 18,
    color: COLORS.textPrimary,
  },
  sectionCounterText: {
    ...TYPOGRAPHY.medium,
    fontSize: 12,
    color: COLORS.textMuted,
  },
  // Empty State
  emptyContainer: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 32,
    alignItems: 'center',
    borderWidth: 1,
    borderColor: COLORS.border,
    marginVertical: 10,
  },
  emptyIconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: COLORS.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
    borderWidth: 1.5,
    borderColor: 'rgba(255, 94, 58, 0.25)',
  },
  emptyTitle: {
    ...TYPOGRAPHY.extraBold,
    fontSize: 16,
    color: COLORS.textPrimary,
    marginBottom: 8,
    textAlign: 'center',
  },
  emptySubtitle: {
    ...TYPOGRAPHY.regular,
    fontSize: 12,
    color: COLORS.textSecondary,
    textAlign: 'center',
    lineHeight: 18,
    marginBottom: 20,
    maxWidth: 290,
  },
  startOrderBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 24,
    paddingVertical: 12,
    borderRadius: 22,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 3 },
    shadowOpacity: 0.25,
    shadowRadius: 6,
    elevation: 3,
  },
  startOrderBtnText: {
    ...TYPOGRAPHY.bold,
    color: '#FFFFFF',
    fontSize: 13,
  },
  // Active Orders Section
  activeSection: {
    marginBottom: 22,
  },
  activeOrderCard: {
    backgroundColor: COLORS.surface,
    borderRadius: 18,
    padding: 16,
    borderWidth: 1,
    borderColor: '#FED7AA',
    marginBottom: 14,
    shadowColor: COLORS.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.08,
    shadowRadius: 8,
    elevation: 2,
  },
  activeHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    marginRight: 10,
  },
  orderTopBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 12,
  },
  activeQueueNum: {
    ...TYPOGRAPHY.black,
    fontSize: 17,
    color: COLORS.primary,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 10,
  },
  statusBadgeText: {
    ...TYPOGRAPHY.bold,
    fontSize: 11,
  },
  stepsRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#F1F5F9',
    marginBottom: 12,
  },
  stepItem: {
    alignItems: 'center',
    gap: 5,
    minWidth: 46,
  },
  stepDot: {
    width: 24,
    height: 24,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
  },
  stepDotDone: {
    backgroundColor: COLORS.green,
  },
  stepDotInactive: {
    backgroundColor: '#E2E8F0',
  },
  stepTrackLine: {
    flex: 1,
    height: 2,
    backgroundColor: '#E2E8F0',
    marginTop: 11,
    marginHorizontal: 2,
  },
  stepTrackLineDone: {
    backgroundColor: COLORS.green,
  },
  stepLabelText: {
    ...TYPOGRAPHY.medium,
    fontSize: 10.5,
    color: COLORS.textMuted,
  },
  stepLabelTextDone: {
    ...TYPOGRAPHY.bold,
    color: COLORS.textPrimary,
  },
  shopInfoBox: {
    marginBottom: 14,
  },
  activeShopName: {
    ...TYPOGRAPHY.bold,
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  activeCanteenName: {
    ...TYPOGRAPHY.regular,
    fontSize: 11,
    color: COLORS.textSecondary,
  },
  activeItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 4,
  },
  activeItemName: {
    ...TYPOGRAPHY.regular,
    fontSize: 12,
    color: COLORS.textPrimary,
  },
  activePriceText: {
    ...TYPOGRAPHY.bold,
    fontSize: 13,
    color: COLORS.primary,
  },
  activeItemOptionsText: {
    ...TYPOGRAPHY.medium,
    fontSize: 11,
    color: COLORS.textSecondary,
    marginLeft: 10,
    marginTop: 2,
  },
  activeSpecialNotesBox: {
    backgroundColor: 'rgba(234, 88, 12, 0.08)',
    borderLeftWidth: 3,
    borderLeftColor: COLORS.primary,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 4,
    marginTop: 8,
  },
  activeSpecialNotesText: {
    ...TYPOGRAPHY.medium,
    fontSize: 11,
    color: COLORS.primary,
  },
  fastTrackBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#EA580C',
    paddingVertical: 10,
    borderRadius: 12,
    marginBottom: 8,
    borderWidth: 1,
    borderColor: '#C2410C',
  },
  fastTrackBtnText: {
    ...TYPOGRAPHY.bold,
    color: '#FFFFFF',
    fontSize: 13,
  },
  passBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.primary,
    paddingVertical: 10,
    borderRadius: 12,
  },
  passBtnGreen: {
    backgroundColor: COLORS.green,
  },
  passBtnText: {
    ...TYPOGRAPHY.bold,
    color: '#FFFFFF',
    fontSize: 13,
  },
  // Order Card Container
  recentCardsContainer: {
    gap: 12,
  },
  orderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    shadowColor: '#0F172A',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.03,
    shadowRadius: 8,
    elevation: 1,
  },
  orderCardTopRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  thumbnailWrapper: {
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#F1F5F9',
    position: 'relative',
    borderWidth: 1,
    borderColor: 'rgba(0, 0, 0, 0.05)',
  },
  thumbnailImage: {
    borderRadius: 14,
  },
  grabBadgeOverlay: {
    position: 'absolute',
    bottom: 4,
    right: 4,
    width: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: '#10B981',
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1.5,
    borderColor: '#FFFFFF',
  },
  orderCardCenterCol: {
    flex: 1,
    marginLeft: 12,
    justifyContent: 'center',
    minWidth: 0,
  },
  dishTitleText: {
    ...TYPOGRAPHY.bold,
    fontSize: 15.5,
    color: '#0F172A',
    marginBottom: 3,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 3,
  },
  canteenSubText: {
    ...TYPOGRAPHY.medium,
    fontSize: 12,
    color: '#64748B',
    flex: 1,
  },
  orderDateText: {
    ...TYPOGRAPHY.regular,
    fontSize: 11,
    color: '#94A3B8',
  },
  orderCardRightCol: {
    alignItems: 'flex-end',
    marginLeft: 10,
    justifyContent: 'space-between',
  },
  orderPriceText: {
    ...TYPOGRAPHY.black,
    fontSize: 16,
    color: '#0F172A',
    marginBottom: 5,
  },
  completedTag: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#ECFDF5',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  completedTagText: {
    ...TYPOGRAPHY.bold,
    fontSize: 10.5,
    color: COLORS.green,
  },
  orderCardDivider: {
    height: 1,
    backgroundColor: '#F1F5F9',
    marginVertical: 11,
  },
  orderCardBottomRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  ratingSection: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  starsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ratedBox: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ratedScoreText: {
    ...TYPOGRAPHY.bold,
    fontSize: 11,
    color: '#D97706',
    marginLeft: 4,
  },
  unratedBox: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  ratePromptText: {
    ...TYPOGRAPHY.medium,
    fontSize: 11,
    color: COLORS.textMuted,
    marginRight: 4,
  },
  reorderPillBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primaryLight,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255, 94, 58, 0.25)',
  },
  reorderPillText: {
    ...TYPOGRAPHY.bold,
    fontSize: 11,
    color: COLORS.primary,
  },
  // Wallet Card
  walletCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  walletIconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.primaryLight,
    justifyContent: 'center',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: 'rgba(255, 94, 58, 0.2)',
  },
  walletPriceOrange: {
    ...TYPOGRAPHY.bold,
    fontSize: 15,
    color: COLORS.primary,
  },
  // Rewards Modal
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(15, 23, 42, 0.55)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  rewardsModalCard: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: COLORS.surface,
    borderRadius: 20,
    padding: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
    elevation: 8,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  modalHeaderTitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  modalTitle: {
    ...TYPOGRAPHY.black,
    fontSize: 17,
    color: COLORS.textPrimary,
  },
  modalCloseBtn: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#F1F5F9',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalPointsBadge: {
    backgroundColor: '#FFF8F1',
    borderRadius: 14,
    padding: 14,
    borderWidth: 1,
    borderColor: '#FED7AA',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalPointsLabel: {
    ...TYPOGRAPHY.medium,
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 2,
  },
  modalPointsNumber: {
    ...TYPOGRAPHY.black,
    fontSize: 22,
    color: COLORS.primary,
  },
  modalSectionTitle: {
    ...TYPOGRAPHY.bold,
    fontSize: 13,
    color: COLORS.textPrimary,
    marginBottom: 10,
  },
  rewardsList: {
    gap: 8,
    marginBottom: 18,
  },
  rewardItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 10,
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  rewardItemTitle: {
    ...TYPOGRAPHY.bold,
    fontSize: 13,
    color: COLORS.textPrimary,
  },
  rewardItemDesc: {
    ...TYPOGRAPHY.regular,
    fontSize: 10,
    color: COLORS.textMuted,
    marginTop: 2,
  },
  redeemActionBtn: {
    backgroundColor: COLORS.primary,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
    marginLeft: 8,
  },
  redeemActionBtnDisabled: {
    backgroundColor: '#E2E8F0',
  },
  redeemActionBtnText: {
    ...TYPOGRAPHY.bold,
    fontSize: 11,
    color: '#FFFFFF',
  },
  redeemActionBtnTextDisabled: {
    color: '#94A3B8',
  },
  modalDoneBtn: {
    backgroundColor: '#F1F5F9',
    paddingVertical: 12,
    borderRadius: 14,
    alignItems: 'center',
  },
  modalDoneBtnText: {
    ...TYPOGRAPHY.bold,
    fontSize: 13,
    color: COLORS.textPrimary,
  },
});
