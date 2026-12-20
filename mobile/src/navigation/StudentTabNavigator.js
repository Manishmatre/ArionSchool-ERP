import React from 'react';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { Platform, StyleSheet, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors } from '../config/theme';
import { useAuth } from '../context/AuthContext';

// Common screens
import AdminDashboardView from '../screens/dashboard/AdminDashboardView';
import DashboardScreen from '../screens/dashboard/DashboardScreen';
import ProfileScreen from '../screens/profile/ProfileScreen';

// Student screens
import MyCoursesScreen from '../screens/courses/MyCoursesScreen';
import ScanPunchScreen from '../screens/attendance/ScanPunchScreen';
import IdCardScreen from '../screens/records/IdCardScreen';

// Parent screens
import FeesScreen from '../screens/records/FeesScreen';
import BusTrackScreen from '../screens/records/BusTrackScreen';
import NoticesScreen from '../screens/notices/NoticesScreen';

// Teacher screens
import TeacherAttendanceScreen from '../screens/teacher/TeacherAttendanceScreen';
import TeacherHomeworkScreen from '../screens/teacher/TeacherHomeworkScreen';
import TimetableScreen from '../screens/records/TimetableScreen';

// Admin / Principal / Owner screens
import AdminApprovalsScreen from '../screens/admin/AdminApprovalsScreen';
import AdminGatePassScreen from '../screens/admin/AdminGatePassScreen';

const Tab = createBottomTabNavigator();

export default function StudentTabNavigator() {
  const { isParent, isTeacher, isAdmin } = useAuth();
  const insets = useSafeAreaInsets();
  const bottomInset = Math.max(insets.bottom, Platform.OS === 'android' ? 16 : 28);
  const tabHeight = 60 + bottomInset;

  return (
    <Tab.Navigator id="SchoolTabs"
      screenOptions={({ route, navigation }) => ({
        tabBarIcon: ({ focused, color, size }) => {
          /** @type {React.ComponentProps<typeof Ionicons>["name"]} */
          let iconName = 'grid-outline';

          if (route.name === 'HomeTab') {
            iconName = focused ? 'home' : 'home-outline';
          } else if (route.name === 'CoursesTab') {
            iconName = focused ? 'book' : 'book-outline';
          } else if (route.name === 'ScanPunchTab') {
            iconName = focused ? 'qr-code' : 'qr-code-outline';
          } else if (route.name === 'IdCardTab') {
            iconName = focused ? 'card' : 'card-outline';
          } else if (route.name === 'ProfileTab') {
            iconName = focused ? 'person' : 'person-outline';
          } else if (route.name === 'FeesTab') {
            iconName = focused ? 'wallet' : 'wallet-outline';
          } else if (route.name === 'BusTrackTab') {
            iconName = focused ? 'bus' : 'bus-outline';
          } else if (route.name === 'NoticesTab') {
            iconName = focused ? 'notifications' : 'notifications-outline';
          } else if (route.name === 'TeacherAttendanceTab') {
            iconName = focused ? 'checkbox' : 'checkbox-outline';
          } else if (route.name === 'TeacherHomeworkTab') {
            iconName = focused ? 'document-text' : 'document-text-outline';
          } else if (route.name === 'TimetableTab') {
            iconName = focused ? 'calendar' : 'calendar-outline';
          } else if (route.name === 'ApprovalsTab') {
            iconName = focused ? 'checkmark-circle' : 'checkmark-circle-outline';
          } else if (route.name === 'GatePassTab') {
            iconName = focused ? 'shield-checkmark' : 'shield-outline';
          } else if (route.name === 'AdminAttendanceTab') {
            iconName = focused ? 'people' : 'people-outline';
          }

          return <Ionicons name={iconName} size={route.name === 'ScanPunchTab' ? 24 : 22} color={color} />;
        },
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: {
          backgroundColor: '#ffffff',
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: tabHeight,
          paddingBottom: bottomInset,
          paddingTop: 8,
          elevation: 10,
          shadowColor: '#000000',
          shadowOffset: { width: 0, height: -2 },
          shadowOpacity: 0.08,
          shadowRadius: 4,
        },
        tabBarLabelStyle: styles.tabBarLabel,
        headerStyle: {
          backgroundColor: colors.primary,
          elevation: 0,
          shadowOpacity: 0,
        },
        headerTintColor: '#ffffff',
        headerTitleStyle: {
          fontWeight: '700',
          fontSize: 18,
        },
        headerLeft: () => {
          if (route.name === 'HomeTab') return null;
          return (
            <TouchableOpacity
              onPress={() => {
                if (navigation.canGoBack()) {
                  navigation.goBack();
                } else {
                  navigation.navigate('HomeTab');
                }
              }}
              style={{ marginLeft: 16, padding: 4 }}
              activeOpacity={0.7}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
            >
              <Ionicons name="arrow-back" size={24} color="#ffffff" />
            </TouchableOpacity>
          );
        },
      })}
    >
      {/* ── 1. PARENT PORTAL TABS ── */}
      {isParent ? (
        <>
          <Tab.Screen
            name="HomeTab"
            component={DashboardScreen}
            options={{ headerShown: false, tabBarLabel: 'Home' }}
          />
          <Tab.Screen
            name="FeesTab"
            component={FeesScreen}
            options={{ title: 'Fee Accounts & Dues', tabBarLabel: 'Fees' }}
          />
          <Tab.Screen
            name="BusTrackTab"
            component={BusTrackScreen}
            options={{ title: 'Live School Bus GPS', tabBarLabel: 'Bus Track' }}
          />
          <Tab.Screen
            name="NoticesTab"
            component={NoticesScreen}
            options={{ title: 'School Circulars & Notices', tabBarLabel: 'Notices' }}
          />
          <Tab.Screen
            name="ProfileTab"
            component={ProfileScreen}
            options={{ title: 'Parent Profile', tabBarLabel: 'Profile' }}
          />
        </>
      ) : isTeacher ? (
        /* ── 2. TEACHER PORTAL TABS ── */
        <>
          <Tab.Screen
            name="HomeTab"
            component={DashboardScreen}
            options={{ headerShown: false, tabBarLabel: 'Home' }}
          />
          <Tab.Screen
            name="TeacherAttendanceTab"
            component={TeacherAttendanceScreen}
            options={{ title: 'Daily Attendance Register', tabBarLabel: 'Attendance' }}
          />
          <Tab.Screen
            name="TeacherHomeworkTab"
            component={TeacherHomeworkScreen}
            options={{ title: 'Homework & Assignments', tabBarLabel: 'Homework' }}
          />
          <Tab.Screen
            name="TimetableTab"
            component={TimetableScreen}
            options={{ title: 'Class Timetable', tabBarLabel: 'Schedule' }}
          />
          <Tab.Screen
            name="ProfileTab"
            component={ProfileScreen}
            options={{ title: 'Faculty Profile', tabBarLabel: 'Profile' }}
          />
        </>
      ) : isAdmin ? (
        /* ── 3. SCHOOL ADMIN / PRINCIPAL / OWNER PORTAL TABS ── */
        <>
          <Tab.Screen
            name="HomeTab"
            component={AdminDashboardView}
            options={{ headerShown: false, tabBarLabel: 'Dashboard' }}
          />
          <Tab.Screen
            name="ApprovalsTab"
            component={AdminApprovalsScreen}
            options={{ title: 'Multi-Level Approvals Hub', tabBarLabel: 'Approvals' }}
          />
          <Tab.Screen
            name="GatePassTab"
            component={AdminGatePassScreen}
            options={{ title: 'Visitor Gate Pass Desk', tabBarLabel: 'Gate Pass' }}
          />
          <Tab.Screen
            name="AdminAttendanceTab"
            component={TeacherAttendanceScreen}
            options={{ title: 'Daily Attendance Register', tabBarLabel: 'Attendance' }}
          />
          <Tab.Screen
            name="ProfileTab"
            component={ProfileScreen}
            options={{ title: 'Executive Profile', tabBarLabel: 'Profile' }}
          />
        </>
      ) : (
        /* ── 4. STUDENT PORTAL TABS (DEFAULT) ── */
        <>
          <Tab.Screen
            name="HomeTab"
            component={DashboardScreen}
            options={{ headerShown: false, tabBarLabel: 'Home' }}
          />
          <Tab.Screen
            name="CoursesTab"
            component={MyCoursesScreen}
            options={{ title: 'My Classes & Subjects', tabBarLabel: 'Classes' }}
          />
          <Tab.Screen
            name="ScanPunchTab"
            component={ScanPunchScreen}
            options={{ title: 'QR Attendance Punch', tabBarLabel: 'QR Punch' }}
          />
          <Tab.Screen
            name="IdCardTab"
            component={IdCardScreen}
            options={{ title: 'Digital ID Card', tabBarLabel: 'ID Card' }}
          />
          <Tab.Screen
            name="ProfileTab"
            component={ProfileScreen}
            options={{ title: 'My Profile', tabBarLabel: 'Profile' }}
          />
        </>
      )}
    </Tab.Navigator>
  );
}

const styles = StyleSheet.create({
  tabBarLabel: {
    fontSize: 11,
    fontWeight: '600',
  },
});
