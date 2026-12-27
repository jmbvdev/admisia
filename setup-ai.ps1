# Windows x64, PowerShell 7. Keep model weights outside version control.
$ErrorActionPreference = 'Stop'
$root = Join-Path $PSScriptRoot '.local-ai'
New-Item -ItemType Directory -Force -Path $root | Out-Null
function Install-AdmisiaAsset([string]$Url,[string]$Digest,[string]$Folder) {
    $target = Join-Path $root ($Url.Split('/')[-1])
    if (!(Test-Path -LiteralPath $target) -or (Get-FileHash -LiteralPath $target).Hash -ne $Digest) {
        Write-Host "Downloading $target"
        curl.exe --fail --location --retry 3 --output "$target.part" $Url
        if ($LASTEXITCODE -ne 0 -or (Get-FileHash -LiteralPath "$target.part").Hash -ne $Digest) {
            throw "Download or integrity check failed for $target"
        }
        Move-Item -LiteralPath "$target.part" -Destination $target -Force
    }
    if ($Folder -and !(Test-Path (Join-Path $root $Folder))) {
        Expand-Archive -LiteralPath $target -DestinationPath (Join-Path $root $Folder)
    }
    Write-Host "Verified $target"
}
Install-AdmisiaAsset 'https://github.com/ggml-org/llama.cpp/releases/download/b13726/llama-b13726-bin-win-cpu-x64.zip' 'a4e5669eb5e6e91cd7d7b234c4a8a6d061746fd385f59ed28f0815ae32133a08' 'llama'
Install-AdmisiaAsset 'https://github.com/ggml-org/whisper.cpp/releases/download/b5907/whisper-bin-x64.zip' 'ecca07b277d943e9b9f4712856a144b857271a6b333104e511e1988e80db582b' 'whisper'
Install-AdmisiaAsset 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-large-v3-turbo-q5_0.bin' '394221709cd5ad1f40c46e6031ca61bce88931e6e088c188294c6d5a55ffa7e2'
Install-AdmisiaAsset 'https://huggingface.co/unsloth/Qwen3-4B-Instruct-2507-GGUF/resolve/main/Qwen3-4B-Instruct-2507-Q4_K_M.gguf' '3605803b982cb64aead44f6c1b2ae36e3acdb41d8e46c8a94c6533bc4c67e597'
Install-AdmisiaAsset 'https://huggingface.co/ggml-org/Qwen2.5-VL-3B-Instruct-GGUF/resolve/main/Qwen2.5-VL-3B-Instruct-Q4_K_M.gguf' 'd02fe9b69ad8cadbbd228e387667af66612c44bed29ffc8eb1e7caf9ac486c12'
Install-AdmisiaAsset 'https://huggingface.co/ggml-org/Qwen2.5-VL-3B-Instruct-GGUF/resolve/main/mmproj-Qwen2.5-VL-3B-Instruct-f16.gguf' 'b9160fe9d814d1fadf68395677468534778b39ac33c2e7561b7b218626e60d5e'

# Optional NVIDIA acceleration. Keep CPU assets as the fallback.
if (Get-Command nvidia-smi -ErrorAction SilentlyContinue) {
    Install-AdmisiaAsset 'https://github.com/ggml-org/whisper.cpp/releases/download/b5907/whisper-bin-win-cuda-11.8.0-x64.zip' '0ac127220f4f2f97b93a183327a67d177cdbd8c755f0d5c91b56fda7196eff77' 'cuda11'
    Install-AdmisiaAsset 'https://github.com/ggml-org/llama.cpp/releases/download/b13726/llama-b13726-bin-win-vulkan-x64.zip' 'a8850b42cdcea9f407c748c1dad116472f9f862d83491ec6a60a15cc4ca5cac5' 'vulkan'
}
