if (-not ('ACRDesk' -as [type])) {
Add-Type -TypeDefinition @'
using System;
using System.Text;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.ComponentModel;
public static class ACRDesk {
  [StructLayout(LayoutKind.Sequential,CharSet=CharSet.Unicode)]
  private struct STARTUPINFO {
    public int cb;
    public string lpReserved, lpDesktop, lpTitle;
    public uint dwX,dwY,dwXSize,dwYSize,dwXCountChars,dwYCountChars,dwFillAttribute,dwFlags;
    public ushort wShowWindow, cbReserved2;
    public IntPtr lpReserved2,hStdInput,hStdOutput,hStdError;
  }
  [StructLayout(LayoutKind.Sequential)]
  private struct PROCESS_INFORMATION {
    public IntPtr hProcess,hThread;
    public int dwProcessId,dwThreadId;
  }
  [DllImport("user32.dll",CharSet=CharSet.Unicode,SetLastError=true)]
  private static extern IntPtr CreateDesktopW(string n,IntPtr d,IntPtr dm,uint flags,uint access,IntPtr sa);
  [DllImport("user32.dll")] private static extern bool CloseDesktop(IntPtr handle);
  [DllImport("kernel32.dll",CharSet=CharSet.Unicode,SetLastError=true)]
  private static extern bool CreateProcessW(string app, StringBuilder args, IntPtr pa, IntPtr ta, bool inherit,uint flags,IntPtr env,string dir,ref STARTUPINFO si,out PROCESS_INFORMATION pi);
  [DllImport("kernel32.dll")] private static extern bool CloseHandle(IntPtr handle);
  [DllImport("user32.dll",SetLastError=true)] private static extern IntPtr GetThreadDesktop(int tid);
  [DllImport("user32.dll",CharSet=CharSet.Unicode,SetLastError=true)]
  private static extern IntPtr OpenDesktopW(string n, uint f, bool inh, uint access);
  private delegate bool WindowCheck(IntPtr h,IntPtr p);
  [DllImport("user32.dll",SetLastError=true)] private static extern bool EnumDesktopWindows(IntPtr d,WindowCheck cb,IntPtr data);
  [DllImport("user32.dll")] private static extern uint GetWindowThreadProcessId(IntPtr h,out int p);
  public static int PrivateWindows(string name, int process) {
    if(!name.StartsWith("ACR_"))throw new ArgumentException();
    IntPtr d=OpenDesktopW(name,0,false,0x41);
    if(d==IntPtr.Zero) throw new Win32Exception();
    int count=0;
    try{
      EnumDesktopWindows(d,delegate(IntPtr h, IntPtr data) {
        int pid; GetWindowThreadProcessId(h,out pid); if(pid==process)count++; return true;
      },IntPtr.Zero);
    }finally{ CloseDesktop(d); }
    return count;
  }
  [DllImport("user32.dll",CharSet=CharSet.Unicode,SetLastError=true)]
  private static extern bool GetUserObjectInformationW(IntPtr handle,int what,StringBuilder name,int len,out uint needed);
  [DllImport("kernel32.dll")] private static extern int GetCurrentThreadId();
  public static string OwnDesk(){return OnDesktop(GetCurrentThreadId());}
  public static int PrivatePowerShell(string name,string app,string script,string action) {
    var si=new STARTUPINFO(); si.cb=Marshal.SizeOf(si);
    si.lpDesktop=name; si.dwFlags=1; si.wShowWindow=0;
    PROCESS_INFORMATION pi;
    var args=new StringBuilder("\""+app+"\" -NoProfile -WindowStyle Hidden -NonInteractive -File \""+script+"\" -Action "+action+" -Inside");
    if(!CreateProcessW(app,args,IntPtr.Zero,IntPtr.Zero,false,0x08000000,IntPtr.Zero,System.IO.Path.GetDirectoryName(script),ref si,out pi))throw new Win32Exception();
    CloseHandle(pi.hProcess);CloseHandle(pi.hThread);return pi.dwProcessId;
  }
  [DllImport("oleaut32.dll",PreserveSig=false)]
  private static extern void GetActiveObject(ref Guid clsid, IntPtr reserved, [MarshalAs(UnmanagedType.IUnknown)] out object result);
  public static object Active() {
    Guid clsid=Type.GetTypeFromProgID("Photoshop.Application",true).GUID;
    object result; GetActiveObject(ref clsid,IntPtr.Zero,out result);
    return result;
  }
  public static string OnDesktop(int tid) {
    var s=new StringBuilder(256); uint n;
    var h=GetThreadDesktop(tid);
    if(h==IntPtr.Zero || !GetUserObjectInformationW(h,2,s,512,out n)) return "n/a:"+Marshal.GetLastWin32Error().ToString();
    return s.ToString();
  }
  public static int Start(string exe, string name) {
    return Launch(exe,name,"",false);
  }
  public static int StartRawHelper(string app,string name,string script) {
    if(script.Contains("\"") || !name.StartsWith("ACR_")) throw new ArgumentException();
    return Launch(app,name," -NoProfile -WindowStyle Hidden -NonInteractive -File \""+script+"\" -Inside",true);
  }
  private static int Launch(string exe,string name,string args,bool helper) {
    var desktop=CreateDesktopW(name,IntPtr.Zero,IntPtr.Zero,0,0x00c3,IntPtr.Zero);
    if(desktop==IntPtr.Zero) throw new Win32Exception();
    try{
      var si=new STARTUPINFO(); si.cb=Marshal.SizeOf(si);
      si.lpDesktop=name; si.dwFlags=1; si.wShowWindow=0;
      PROCESS_INFORMATION pi;
      if(!CreateProcessW(exe,new StringBuilder("\""+exe+"\""+args),IntPtr.Zero,IntPtr.Zero,false,
           helper?0x08000000u:0u,IntPtr.Zero,System.IO.Path.GetDirectoryName(exe),ref si,out pi)) throw new Win32Exception();
      try{
        for (int i=0;i<150;i++) {
          if(OnDesktop(pi.dwThreadId)==name || (helper && PrivateWindows(name,pi.dwProcessId)>0)) break;
          System.Threading.Thread.Sleep(50);
        }
        return pi.dwProcessId;
      }finally{CloseHandle(pi.hProcess); CloseHandle(pi.hThread);}
    }finally{CloseDesktop(desktop);}
  }
}
'@
}
