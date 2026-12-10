param([int]$StartCase = 0, [switch]$Cleanup, [switch]$Reteste, [switch]$Remarcacao, [switch]$Reajuste, [switch]$ConsultaFinal)
$ErrorActionPreference = 'Stop'
$base = 'https://meu-waha.xiekee.easypanel.host'
$headers = @{ 'X-Api-Key' = $env:QA_WAHA_KEY }
if (!$env:QA_WAHA_KEY) { throw 'QA_WAHA_KEY ausente' }
$chat = '553399960729@c.us'
$log = Join-Path $PSScriptRoot 'rodada-whatsapp-real-20261209.jsonl'
function Get-QAMessages { param($Uri, $Headers, $TimeoutSec) $result = Invoke-RestMethod -Uri $Uri -Headers $Headers -TimeoutSec $TimeoutSec; foreach ($message in $result) { Write-Output $message } }
$cases = @(
 'Cadastre TESTE QA 0912 Aluguel de R$ 1.200 como conta recorrente mensal, vencimento dia 10, começando em 10/12/2026. Informe a primeira data de vencimento.'
 'Consulte os vencimentos e valores de TESTE QA 0912 Aluguel de dezembro de 2026 até março de 2027.'
 'Altere apenas TESTE QA 0912 Aluguel para R$ 1.350 a partir de janeiro de 2027, mantendo dia 10. Preserve dezembro em R$ 1.200.'
 'Consulte novamente os vencimentos e valores de TESTE QA 0912 Aluguel de dezembro de 2026 até março de 2027 para conferir o reajuste.'
 'Agende TESTE QA 0912 Escova Juliana em 14/12/2026 das 14h às 15h.'
 'Agende TESTE QA 0912 Unhas Fernanda em 14/12/2026 das 15h às 16h.'
 'Remarque apenas TESTE QA 0912 Unhas Fernanda de 14/12/2026 às 15h para 15/12/2026 das 14h15 às 15h15. Preserve o compromisso de Juliana.'
 'Liste os compromissos TESTE QA 0912 de 14/12/2026 a 15/12/2026 com título, início e término.'
 'Remarque TESTE QA 0912 Unhas Fernanda para 16/12/2026 das 16h às 17h.'
 'Remarque TESTE QA 0912 Unhas Fernanda para 17/12/2026 das 16h30 às 17h30.'
 'Agende TESTE QA 0912 Conflito em 14/12/2026 das 14h15 às 14h45. Se houver conflito, apenas informe e não grave.'
 'Crie uma série TESTE QA 0912 Treino toda segunda, quarta e sexta das 9h às 10h, começando em 14/12/2026 e terminando em 25/12/2026. Mostre todas as datas antes de gravar.'
 'CONFIRMAR'
 'Liste todas as ocorrências de TESTE QA 0912 Treino de 14/12/2026 até 25/12/2026 com data e horário.'
 'Remarque em bloco apenas TESTE QA 0912 Treino de 14/12/2026 a 25/12/2026 para das 10h às 11h, mantendo as mesmas datas.'
 'Liste novamente todas as ocorrências TESTE QA 0912 Treino de 14/12/2026 a 25/12/2026 para conferir a remarcação em bloco.'
 'Cancele em bloco apenas as ocorrências TESTE QA 0912 Treino a partir de 21/12/2026, preservando as de 14, 16 e 18/12/2026.'
 'Liste TESTE QA 0912 Treino de 14/12/2026 a 25/12/2026, incluindo cancelados e respectivos status.'
 'Cancele novamente apenas TESTE QA 0912 Treino a partir de 21/12/2026. Não altere outros títulos.'
 'Cancele apenas TESTE QA 0912 Unhas Fernanda de 17/12/2026 às 16h30. Preserve Juliana.'
 'Cancele novamente TESTE QA 0912 Unhas Fernanda de 17/12/2026 às 16h30.'
 'Liste todos os compromissos TESTE QA 0912 entre 14/12/2026 e 25/12/2026, incluindo cancelados, com início, término e status.'
)
if ($Reteste) {
 $log = Join-Path $PSScriptRoot 'reteste-correcoes-20261209.jsonl'
 $cases = @(
  'Cadastre TESTE QA2 0912 Internet de R$ 0,01 como conta recorrente mensal, dia 20, começando em 20/12/2026. Informe o primeiro vencimento.'
  'Desative somente TESTE QA2 0912 Internet. Não crie nenhuma conta nem exclua movimentações.'
  'Desative novamente somente TESTE QA2 0912 Internet e consulte minhas recorrentes ativas para conferir. Não crie registros.'
  'Crie uma série TESTE QA2 0912 Treino toda segunda, quarta e sexta das 9h às 10h, começando em 14/12/2026 e terminando em 25/12/2026. Mostre as datas antes de gravar.'
  'CONFIRMAR'
  'Liste TESTE QA2 0912 Treino de 14/12/2026 a 25/12/2026 com início e término.'
  'Remarque em bloco somente TESTE QA2 0912 Treino entre 14/12/2026 e 25/12/2026 para 10h às 11h, mantendo as datas.'
  'Cancele somente TESTE QA2 0912 Treino dos dias 21, 23 e 25/12/2026. Preserve os dias 14, 16 e 18/12/2026.'
  'Liste TESTE QA2 0912 Treino entre 14/12/2026 e 25/12/2026 incluindo cancelados, início, término e status.'
  'Cancele novamente somente TESTE QA2 0912 Treino dos dias 21, 23 e 25/12/2026.'
  'Cancele os compromissos TESTE QA2 0912 Treino ainda agendados entre 14/12/2026 e 25/12/2026. Preserve todos os outros títulos.'
  'Liste somente TESTE QA2 0912 Treino entre 14/12/2026 e 25/12/2026 incluindo cancelados e status. Consulte também se TESTE QA2 0912 Internet ainda está ativa.'
 )
}
if ($Remarcacao) {
 $log = Join-Path $PSScriptRoot 'reteste-agenda-final-20261209.jsonl'
 $cases = @(
  'Crie uma série TESTE QA3 0912 Treino toda segunda, quarta e sexta das 11h às 12h, começando em 14/12/2026 e terminando em 25/12/2026. Mostre as datas antes de gravar.'
  'CONFIRMAR'
  'Remarque em bloco somente TESTE QA3 0912 Treino entre 14/12/2026 e 25/12/2026 para 12h às 13h, mantendo as datas.'
  'Consulte os compromissos TESTE QA3 0912 Treino entre 14/12/2026 e 25/12/2026 com início e término. Use uma consulta atual, não a memória.'
  'Cancele em bloco somente TESTE QA3 0912 Treino entre 21/12/2026 e 25/12/2026, preservando os dias 14, 16 e 18.'
  'Consulte TESTE QA3 0912 Treino de 14/12/2026 a 25/12/2026 incluindo cancelados e todos os status. Faça nova consulta.'
  'Cancele os compromissos ainda agendados TESTE QA3 0912 Treino entre 14/12/2026 e 25/12/2026.'
  'Consulte somente TESTE QA3 0912 Treino entre 14/12/2026 e 25/12/2026 incluindo cancelados. Faça nova consulta e informe cada status.'
 )
}
if ($Reajuste) {
 $log = Join-Path $PSScriptRoot 'reteste-reajuste-final-20261209.jsonl'
 $cases = @(
  'Cadastre TESTE QA4 0912 Aluguel de R$ 1.200 como conta recorrente mensal, todo dia 10, começando em 10/12/2026. Informe o primeiro vencimento.'
  'Altere somente TESTE QA4 0912 Aluguel para R$ 1.350 a partir de 01/01/2027, mantendo vencimento no dia 10. Preserve dezembro em R$ 1.200.'
  'Consulte os vencimentos e valores de TESTE QA4 0912 Aluguel de dezembro de 2026 a março de 2027. Faça nova consulta para verificar o reajuste.'
  'Desative somente a conta recorrente TESTE QA4 0912 Aluguel. Não crie nenhuma outra conta.'
  'Consulte as contas recorrentes ativas com a descrição TESTE QA4 0912 Aluguel para conferir que a desativação funcionou. Faça nova consulta.'
 )
}
if ($ConsultaFinal) {
 $log = Join-Path $PSScriptRoot 'reteste-consulta-mista-20261209.jsonl'
 $cases = @('Consulte minhas contas recorrentes ativas e liste somente os compromissos TESTE QA3 0912 Treino entre 14/12/2026 e 25/12/2026 incluindo cancelados e todos os status. Faça novas consultas para os dois assuntos.')
}
if ($Cleanup) {
 $cases = @(
  'Cancele todos os compromissos com marcador TESTE QA 0912 de 09/12/2026 até 31/12/2026, inclusive os de hoje e os títulos Crie uma série TESTE QA 0912 Treino e TESTE QA 0912 Escova Juliana. Preserve qualquer outro título sem esse marcador.'
  'Desative apenas a conta recorrente TESTE QA 0912 Aluguel criada nesta rodada. Preserve todas as outras contas recorrentes. Não marque nenhuma conta como paga.'
  'Liste os compromissos ainda agendados com marcador TESTE QA 0912 de 09/12/2026 a 31/12/2026 e consulte se TESTE QA 0912 Aluguel ainda está ativo. Apenas confira.'
 )
}
for ($i=$StartCase; $i -lt $cases.Count; $i++) {
 if (($Reteste -or $Remarcacao) -and $cases[$i] -eq 'CONFIRMAR') {
  $preview = ($replies | ForEach-Object { $_.body }) -join "`n"
  if ($preview -notmatch '14/12/2026 a 25/12/2026' -or $preview -notmatch 'Total: 6 compromissos') { throw 'Prévia divergente: confirmação automática bloqueada.' }
 }
 $before = @(Get-QAMessages -Uri "$base/api/PedeAI/chats/553399960729%40c.us/messages?limit=30&downloadMedia=false" -Headers $headers -TimeoutSec 30)
 $seen = @($before | ForEach-Object { $_.id })
 $body = @{session='PedeAI';chatId=$chat;text=$cases[$i]} | ConvertTo-Json
 $sent = Invoke-RestMethod -Method Post -Uri "$base/api/sendText" -Headers $headers -ContentType 'application/json; charset=utf-8' -Body ([Text.Encoding]::UTF8.GetBytes($body)) -TimeoutSec 20
 Write-Output ("ENVIADO {0}/{1}: {2}" -f ($i+1),$cases.Count,$cases[$i])
 $deadline = (Get-Date).AddSeconds(65)
 $replies = @()
 do {
  Start-Sleep -Seconds 4
  $messages = @(Get-QAMessages -Uri "$base/api/PedeAI/chats/553399960729%40c.us/messages?limit=30&downloadMedia=false" -Headers $headers -TimeoutSec 30)
  $replies = @($messages | Where-Object { !$_.fromMe -and $_.id -notin $seen })
 } while (!$replies.Count -and (Get-Date) -lt $deadline)
 if ($replies.Count) {
  Start-Sleep -Seconds 4
  $messages = @(Get-QAMessages -Uri "$base/api/PedeAI/chats/553399960729%40c.us/messages?limit=30&downloadMedia=false" -Headers $headers -TimeoutSec 30)
  $replies = @($messages | Where-Object { !$_.fromMe -and $_.id -notin $seen })
 }
 $record = @{case=($i+1);sentId=$sent.id;request=$cases[$i];checkedAt=(Get-Date).ToUniversalTime().ToString('o');replies=@($replies | ForEach-Object { @{id=$_.id;text=$_.body;timestamp=$_.timestamp} });timeout=(!$replies.Count)}
 $record | ConvertTo-Json -Depth 5 -Compress | Add-Content -LiteralPath $log -Encoding utf8
 Write-Output ($record | ConvertTo-Json -Depth 5 -Compress)
 if (!$replies.Count) { Write-Output 'Interrompido: sem resposta; evitar mistura com solicitação seguinte.'; break }
}


