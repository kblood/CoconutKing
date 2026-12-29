# Sourced by the build scripts. Blood needs a clang and a wasm-ld of the same LLVM, both with the WebAssembly target.
VSLLVM="C:/Program Files/Microsoft Visual Studio/2022/Professional/VC/Tools/Llvm/x64/bin"
export BLOOD_CC="${BLOOD_CC:-$VSLLVM/clang.exe}" BLOOD_WASM_LD="${BLOOD_WASM_LD:-$VSLLVM/wasm-ld.exe}"
BLOOD="${BLOOD:-/c/Users/Caldor/AppData/Local/Programs/Blood/bin/blood.exe}"
