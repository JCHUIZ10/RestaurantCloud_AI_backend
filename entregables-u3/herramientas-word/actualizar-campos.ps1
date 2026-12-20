param($src,$dst,$pdf)
$w=New-Object -ComObject Word.Application; $w.Visible=$false; $w.DisplayAlerts=0
try{
 $d=$w.Documents.Open($src,$false,$false)
 $d.Repaginate()
 [void]$d.Fields.Update()
 foreach($t in $d.TablesOfFigures){[void]$t.Update()}
 foreach($t in $d.TablesOfContents){[void]$t.Update()}
 [void]$d.Fields.Update()
 foreach($t in $d.TablesOfFigures){[void]$t.Update()}
 foreach($t in $d.TablesOfContents){[void]$t.Update()}
 $d.SaveAs2($dst)
 $d.ExportAsFixedFormat($pdf,17)
 "pages: " + $d.ComputeStatistics(2)
 $d.Close(0)
}finally{$w.Quit()}
