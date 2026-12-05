package com.shayn.agent
import android.accessibilityservice.AccessibilityService
import android.view.accessibility.AccessibilityEvent
class ShaynAccessibilityService:AccessibilityService(){
 companion object{ @Volatile var instance:ShaynAccessibilityService?=null }
 override fun onServiceConnected(){super.onServiceConnected();instance=this}
 override fun onAccessibilityEvent(event:AccessibilityEvent?){}
 override fun onInterrupt(){}
 override fun onDestroy(){instance=null;super.onDestroy()}
}